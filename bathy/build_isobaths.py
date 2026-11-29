#!/usr/bin/env python3
"""
Isobathes nettes (lignes vectorielles) pour la carte de l'appli, à partir des données officielles du Shom.

  • Petits fonds (1, 2, 3, 5, 10 m) : Litto3D® Réunion 2016 — MNT 1 m, dalles ASC de 1 km², projection
    RGR92 / UTM 40S (EPSG:2975). Couvre la mer jusqu'à l'isobathe 10 m environ.
  • Au-delà (15, 20, 30, 50, 100 m) : MNT bathymétrique de façade HOMONIM (~100 m, WGS84), format ASC.

Téléchargement gratuit (compte Shom) : https://diffusion.shom.fr — « Litto3D Réunion 2016 » et
« MNT bathymétrique de façade de La Réunion (HOMONIM) ». Décompresser, puis :

  pip install numpy matplotlib pyproj shapely
  python build_isobaths.py --litto3d /chemin/dalles_asc --homonim /chemin/homonim.asc -o isobathes.geojson

Le fichier produit se place dans bathy/ du dépôt de données : il est publié avec forecast.json.
"""
from __future__ import annotations

import argparse
import glob
import json
import os

import numpy as np
from matplotlib import contour as mcontour  # noqa: F401  (backend de contours)
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from pyproj import Transformer
from shapely.geometry import LineString, mapping

SHALLOW = [5, 10]
DEEP = [15, 20, 25, 30, 35, 40, 45, 50]


def read_asc(path: str):
    head = {}
    with open(path) as f:
        for _ in range(6):
            k, v = f.readline().split()[:2]
            head[k.lower()] = float(v)
        data = np.loadtxt(f, dtype=np.float32)
    nodata = head.get("nodata_value", -99999)
    data[data == nodata] = np.nan
    cs = head["cellsize"]
    x0 = head.get("xllcorner", head.get("xllcenter", 0) - cs / 2)
    y0 = head.get("yllcorner", head.get("yllcenter", 0) - cs / 2)
    nrows, ncols = data.shape
    xs = x0 + cs * (np.arange(ncols) + 0.5)
    ys = y0 + cs * (nrows - np.arange(nrows) - 0.5)   # ligne 0 = nord
    return xs, ys, data


def smooth(a: np.ndarray, k: int = 2) -> np.ndarray:
    """Lissage par moyenne glissante (2k+1)² en ignorant les vides : supprime le bruit lidar sans déplacer les courbes."""
    v = np.where(np.isnan(a), 0, a); w = (~np.isnan(a)).astype(np.float32)
    def box(m):
        c = np.cumsum(np.cumsum(np.pad(m, k + 1, mode="edge"), 0), 1)
        n = 2 * k + 1
        return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n])[: m.shape[0], : m.shape[1]]
    out = box(v) / np.maximum(box(w), 1e-6)
    out[np.isnan(a)] = np.nan
    return out


def contours(xs, ys, depth, levels):
    """depth : profondeur positive vers le bas. Renvoie [(niveau, [(x, y), ...])]."""
    fig = plt.figure()
    cs = plt.contour(xs, ys, depth, levels=levels)
    out = []
    for lvl, segs in zip(cs.levels, cs.allsegs):
        for seg in segs:
            if len(seg) >= 4:
                out.append((float(lvl), seg))
    plt.close(fig)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--litto3d", help="dossier des dalles ASC Litto3D (MNT)")
    ap.add_argument("--homonim", help="fichier ASC du MNT HOMONIM (WGS84)")
    ap.add_argument("--homonim-depth-positive", action="store_true", help="si HOMONIM est en profondeurs positives")
    ap.add_argument("--step", type=int, default=2, help="sous-échantillonnage Litto3D (2 = maille 2 m)")
    ap.add_argument("--tolerance", type=float, default=1.5, help="simplification des lignes, en mètres")
    ap.add_argument("--min-length", type=float, default=25, help="longueur minimale d'une ligne conservée, en mètres")
    ap.add_argument("-o", "--out", default="isobathes.geojson")
    a = ap.parse_args()

    to_wgs = Transformer.from_crs("EPSG:2975", "EPSG:4326", always_xy=True)
    feats = []

    if a.litto3d:
        tiles = sorted(glob.glob(os.path.join(a.litto3d, "**", "*.asc"), recursive=True))
        print(f"Litto3D : {len(tiles)} dalles")
        for n, t in enumerate(tiles):
            xs, ys, z = read_asc(t)
            z = z[:: a.step, :: a.step]; xs = xs[:: a.step]; ys = ys[:: a.step]
            depth = smooth(-z)                          # altitude négative en mer -> profondeur positive
            if not np.any(depth > 0.5):
                continue                                # dalle entièrement à terre
            for lvl, seg in contours(xs, ys, depth, SHALLOW):
                line = LineString(seg).simplify(a.tolerance)
                if line.length < a.min_length:
                    continue
                lon, lat = to_wgs.transform(*np.asarray(line.coords).T)
                feats.append({"type": "Feature", "properties": {"depth": int(lvl), "src": "Litto3D"},
                              "geometry": {"type": "LineString", "coordinates": [[round(x, 6), round(y, 6)] for x, y in zip(lon, lat)]}})
            if n % 50 == 0:
                print(f"  {n}/{len(tiles)}")

    if a.homonim:
        xs, ys, z = read_asc(a.homonim)
        depth = z if a.homonim_depth_positive else -z
        for lvl, seg in contours(xs, ys, depth, DEEP):
            line = LineString(seg).simplify(a.tolerance / 111000)
            feats.append({"type": "Feature", "properties": {"depth": int(lvl), "src": "HOMONIM"},
                          "geometry": {"type": "LineString", "coordinates": [[round(x, 6), round(y, 6)] for x, y in line.coords]}})

    fc = {"type": "FeatureCollection", "attribution": "© Shom — Litto3D® Réunion 2016 (Shom/IGN), MNT HOMONIM. Ne pas utiliser pour la navigation.", "features": feats}
    with open(a.out, "w") as f:
        json.dump(fc, f, separators=(",", ":"))
    print(f"{len(feats)} isobathes → {a.out} ({os.path.getsize(a.out) / 1e6:.1f} Mo)")


if __name__ == "__main__":
    main()
