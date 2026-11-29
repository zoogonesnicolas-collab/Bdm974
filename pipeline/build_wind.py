#!/usr/bin/env python3
"""
Service de calcul « vent littoral » — Bord de mer 974.

1. Télécharge la dernière prévision Météo-France AROME Outre-mer (domaine INDIEN, 0,025°, horaire, 48 h),
   paquet SP1 (vent 10 m, rafales, pluie), depuis le stockage open data Météo-France (sans clé).
2. Découpe la zone de La Réunion et calcule vent moyen, rafales et direction en km/h.
3. Récupère les mesures temps réel (pas de 6 min) des stations Météo-France côtières de La Réunion
   (API Données d'observation, clé gratuite) et calcule pour chacune l'écart mesure / modèle.
4. Écrit public/forecast.json, lu par l'application.

Variables d'environnement :
  MF_API_KEY   clé de l'API « Données d'observation » (portail-api.meteofrance.fr) — facultative
  PAGES_URL    adresse publique actuelle de forecast.json — permet de ne pas retélécharger un run déjà traité
"""
from __future__ import annotations

import csv
import io
import json
import math
import os
import sys
import tempfile
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import requests

BASE = "https://meteofrance-pnt.s3.rbx.io.cloud.ovh.net/pnt"
URL = BASE + "/{run}:00:00Z/arome-om/INDIEN/0025/SP1/arome-om-INDIEN__0025__SP1__{grp}__{run}:00:00Z.grib2"
GROUPS = [f"{h:03d}H" for h in range(49)]
OBS = "https://public-api.meteofrance.fr/public/DPObs/v1"
# Emprise de La Réunion (avec marge en mer)
LAT_MIN, LAT_MAX, LON_MIN, LON_MAX = -21.45, -20.80, 55.15, 55.90
OUT = Path(__file__).resolve().parent.parent / "public"
S = requests.Session()
S.headers["User-Agent"] = "bdm974-pipeline/1.0"


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- AROME
def available(run: str) -> bool:
    """Un run est exploitable si la première et la dernière échéance sont publiées."""
    for grp in (GROUPS[0], GROUPS[-1]):
        try:
            r = S.get(URL.format(run=run, grp=grp), headers={"Range": "bytes=0-0"}, timeout=20)
            log(f"  run {run} {grp} -> HTTP {r.status_code}")
            if r.status_code not in (200, 206):
                return False
        except requests.RequestException:
            return False
    return True


def latest_run() -> str | None:
    now = datetime.now(timezone.utc)
    t = now.replace(minute=0, second=0, microsecond=0)
    t -= timedelta(hours=t.hour % 3)
    for k in range(10):
        run = (t - timedelta(hours=3 * k)).strftime("%Y-%m-%dT%H")
        if available(run):
            return run
    return None


GUST_NAMES = ("fg10", "i10fg", "efg10", "p10fg", "gust", "10fg")


def read_group(path: str):
    """Lit une échéance et renvoie (time, lats, lons, ws, wg, wd, precip_cumul) découpés sur La Réunion."""
    import cfgrib  # import tardif : dépendance lourde

    dss = cfgrib.open_datasets(path, backend_kwargs={"indexpath": ""})
    fields, names = {}, []
    lat = lon = valid = None
    for ds in dss:
        for v in ds.data_vars:
            names.append(v)
            da = ds[v]
            if "latitude" not in da.dims:
                continue
            la = ds["latitude"].values
            lo = ds["longitude"].values
            mi = (la >= LAT_MIN) & (la <= LAT_MAX)
            mj = (lo >= LON_MIN) & (lo <= LON_MAX)
            arr = np.asarray(da.values)
            while arr.ndim > 2:
                arr = arr[0]
            fields[v] = arr[np.ix_(mi, mj)]
            lat, lon = la[mi], lo[mj]
            if valid is None and "valid_time" in ds:
                valid = int(np.asarray(ds["valid_time"].values).astype("datetime64[s]").astype(np.int64))
    if "u10" not in fields or "v10" not in fields:
        raise RuntimeError(f"vent 10 m absent du paquet SP1 (variables : {sorted(set(names))})")
    u, v = fields["u10"], fields["v10"]
    ws = np.hypot(u, v) * 3.6
    wd = (270.0 - np.degrees(np.arctan2(v, u))) % 360.0
    wg = None
    for g in GUST_NAMES:
        if g in fields:
            wg = fields[g] * 3.6
            break
    if wg is None and "ugust" in fields and "vgust" in fields:
        wg = np.hypot(fields["ugust"], fields["vgust"]) * 3.6
    tp = None
    for p in ("tp", "tirf", "prate"):
        if p in fields:
            tp = fields[p]
            break
    return valid, lat, lon, ws, wg, wd, tp, sorted(set(names))


def build_grid(run: str):
    times, WS, WG, WD, TP = [], [], [], [], []
    lat = lon = None
    names: list[str] = []
    with tempfile.TemporaryDirectory() as tmp:
        for grp in GROUPS:
            url = URL.format(run=run, grp=grp)
            path = os.path.join(tmp, "f.grib2")
            for attempt in range(3):
                try:
                    with S.get(url, stream=True, timeout=120) as r:
                        r.raise_for_status()
                        with open(path, "wb") as f:
                            for chunk in r.iter_content(1 << 20):
                                f.write(chunk)
                    break
                except requests.RequestException as e:
                    log(f"  {grp} tentative {attempt + 1} échouée : {e}")
                    time.sleep(5)
            else:
                log(f"  {grp} abandonné")
                continue
            valid, la, lo, ws, wg, wd, tp, nm = read_group(path)
            names = nm
            if valid is None:
                valid = int(datetime.strptime(run, "%Y-%m-%dT%H").replace(tzinfo=timezone.utc).timestamp()) + int(grp[:3]) * 3600
            lat, lon = la, lo
            times.append(valid)
            WS.append(ws); WG.append(wg if wg is not None else ws * 1.4); WD.append(wd); TP.append(tp)
            log(f"  {grp} ok ({len(la)}×{len(lo)} points)")
            os.remove(path)
    if not times:
        raise RuntimeError("aucune échéance lisible")
    # Grille régulière : on remet les latitudes dans l'ordre croissant
    order = np.argsort(lat)
    lat = lat[order]
    WS = [a[order] for a in WS]; WG = [a[order] for a in WG]; WD = [a[order] for a in WD]
    TP = [a[order] if a is not None else None for a in TP]
    nlat, nlon = len(lat), len(lon)
    # Pluie horaire à partir du cumul
    rr = []
    for k, a in enumerate(TP):
        if a is None:
            rr.append(None)
        elif k == 0 or TP[k - 1] is None:
            rr.append(np.zeros_like(a))
        else:
            rr.append(np.clip(a - TP[k - 1], 0, None))
    T = len(times)

    def per_cell(stack, nd=0):
        out = []
        for i in range(nlat):
            for j in range(nlon):
                out.append([None if stack[k] is None or not np.isfinite(stack[k][i, j]) else round(float(stack[k][i, j]), nd) if nd else int(round(float(stack[k][i, j]))) for k in range(T)])
        return out

    grid = {"lat0": round(float(lat[0]), 4), "lon0": round(float(lon[0]), 4),
            "dlat": round(float(np.median(np.diff(lat))), 5), "dlon": round(float(np.median(np.diff(lon))), 5),
            "nlat": nlat, "nlon": nlon}
    return {"times": times, "grid": grid, "ws": per_cell(WS), "wg": per_cell(WG), "wd": per_cell(WD),
            "rr": per_cell(rr, 1) if any(a is not None for a in rr) else None, "vars": names}


# ---------------------------------------------------------------- Stations
def _get(row: dict, *keys):
    low = {k.lower(): v for k, v in row.items()}
    for k in keys:
        if k.lower() in low and low[k.lower()] not in ("", None):
            return low[k.lower()]
    return None


def stations(key: str | None, wind: dict | None):
    if not key:
        log("Pas de clé MF_API_KEY : mesures des stations ignorées")
        return []
    h = {"apikey": key, "accept": "*/*"}
    text = None
    global OBS
    for url in (OBS + "/liste-stations", OBS.replace("/v1", "/v2") + "/liste-stations", OBS.replace("/v1", "") + "/liste-stations"):
        r = S.get(url, headers=h, timeout=60)
        log(f"liste-stations {url} -> HTTP {r.status_code}")
        if r.status_code == 200:
            text = r.content.decode("utf-8", "replace")
            OBS = url.rsplit("/liste-stations", 1)[0]   # même version pour les mesures
            break
        log("  réponse :", r.text[:300].replace("\n", " "))
    if text is None:
        log("API ciblée refusée : essai de l'API « Package Observations »")
        return stations_paquet(h, wind)
    sep = ";" if text.count(";") > text.count(",") else ","
    rows = list(csv.DictReader(io.StringIO(text), delimiter=sep))
    out = []
    for row in rows:
        try:
            sid = str(_get(row, "Id_station", "id_station", "id"))
            la = float(str(_get(row, "Latitude", "lat")).replace(",", "."))
            lo = float(str(_get(row, "Longitude", "lon")).replace(",", "."))
        except (TypeError, ValueError):
            continue
        alt_raw = _get(row, "Altitude", "alt")
        alt = float(str(alt_raw).replace(",", ".")) if alt_raw is not None else None
        if not (LAT_MIN <= la <= LAT_MAX and LON_MIN <= lo <= LON_MAX) or (alt is not None and alt > 80):
            continue
        name = _get(row, "Nom_usuel", "nom", "name") or sid
        try:
            rr = S.get(OBS + "/station/infrahoraire-6m", params={"id_station": sid, "format": "json"}, headers=h, timeout=30)
            if rr.status_code != 200:
                log(f"  station {sid} : HTTP {rr.status_code} {rr.text[:120]}")
                continue
            obs = rr.json()
        except (requests.RequestException, ValueError):
            continue
        series = []
        if isinstance(obs, list) and obs and not out:
            log("  champs station :", sorted(obs[0].keys()))
        for o in obs if isinstance(obs, list) else []:
            t = o.get("validity_time") or o.get("reference_time")
            ff, dd = o.get("ff"), o.get("dd")
            fx = next((o[k] for k in ("fxi10", "fxi", "fxy", "fx") if o.get(k) is not None), None)
            if t is None or ff is None:
                continue
            ts = int(datetime.fromisoformat(t.replace("Z", "+00:00")).timestamp())
            series.append((ts, ff * 3.6, None if fx is None else fx * 3.6, dd))
        if not series:
            continue
        series.sort()
        last = series[-1]
        ratio = None
        if wind:
            g = wind["grid"]
            i = round((la - g["lat0"]) / g["dlat"]); j = round((lo - g["lon0"]) / g["dlon"])
            if 0 <= i < g["nlat"] and 0 <= j < g["nlon"]:
                cell = i * g["nlon"] + j
                recent = [s for s in series if s[0] >= last[0] - 3600]
                obs_mean = sum(s[1] for s in recent) / len(recent)
                k = int(np.argmin([abs(t - last[0]) for t in wind["times"]]))
                model = wind["ws"][cell][k]
                if model is not None and model >= 4 and obs_mean >= 2 and abs(wind["times"][k] - last[0]) <= 5400:
                    ratio = round(obs_mean / model, 3)
        out.append({"id": sid, "name": str(name).title(), "lat": la, "lon": lo, "alt": alt,
                    "last": {"t": last[0], "ff": round(last[1]), "fx": None if last[2] is None else round(last[2]), "dd": last[3]},
                    "ratio": ratio})
        time.sleep(1.3)  # quota de l'API (50 requêtes / minute)
    log(f"{len(out)} stations côtières avec mesures")
    return out


def ratio_for(wind, la, lo, series):
    """Écart mesure / AROME sur la dernière heure de mesures."""
    if not wind or not series:
        return None
    g = wind["grid"]
    i = round((la - g["lat0"]) / g["dlat"]); j = round((lo - g["lon0"]) / g["dlon"])
    if not (0 <= i < g["nlat"] and 0 <= j < g["nlon"]):
        return None
    last = series[-1]
    recent = [x for x in series if x[0] >= last[0] - 3600]
    obs_mean = sum(x[1] for x in recent) / len(recent)
    k = int(np.argmin([abs(t - last[0]) for t in wind["times"]]))
    model = wind["ws"][i * g["nlon"] + j][k]
    if model is None or model < 4 or obs_mean < 2 or abs(wind["times"][k] - last[0]) > 5400:
        return None
    return round(obs_mean / model, 3)


def stations_paquet(h: dict, wind: dict | None):
    """API « Package Observations » : toutes les stations du département 974 en un seul appel."""
    base = "https://public-api.meteofrance.fr/public/DPPaquetObs/v1/paquet/infrahoraire-6m"
    r = S.get(base, params={"id-departement": "974", "format": "json"}, headers=h, timeout=90)
    log(f"paquet infrahoraire-6m -> HTTP {r.status_code}")
    if r.status_code != 200:
        log("  réponse :", r.text[:300].replace("\n", " "))
        log("Clé refusée par les deux API : vérifier les souscriptions sur portail-api.meteofrance.fr")
        return []
    rows = r.json()
    if isinstance(rows, dict):
        rows = rows.get("features") or rows.get("data") or []
    by: dict[str, dict] = {}
    for o in rows:
        o = o.get("properties", o) if isinstance(o, dict) else {}
        sid = str(o.get("geo_id_insee") or o.get("id_station") or "")
        try:
            la, lo = float(o.get("lat")), float(o.get("lon"))
        except (TypeError, ValueError):
            continue
        if not sid or not (LAT_MIN <= la <= LAT_MAX and LON_MIN <= lo <= LON_MAX):
            continue
        t, ff = o.get("validity_time") or o.get("reference_time"), o.get("ff")
        if t is None or ff is None:
            continue
        fx = next((o[k] for k in ("fxi10", "fxi", "fxy", "fx") if o.get(k) is not None), None)
        ts = int(datetime.fromisoformat(str(t).replace("Z", "+00:00")).timestamp())
        d = by.setdefault(sid, {"lat": la, "lon": lo, "alt": o.get("alti") or o.get("alt"), "name": o.get("nom_usuel") or o.get("name") or sid, "s": []})
        d["s"].append((ts, ff * 3.6, None if fx is None else fx * 3.6, o.get("dd")))
    out = []
    for sid, d in by.items():
        alt = float(d["alt"]) if d["alt"] not in (None, "") else None
        if alt is not None and alt > 80:
            continue
        d["s"].sort(); last = d["s"][-1]
        out.append({"id": sid, "name": str(d["name"]).title(), "lat": d["lat"], "lon": d["lon"], "alt": alt,
                    "last": {"t": last[0], "ff": round(last[1]), "fx": None if last[2] is None else round(last[2]), "dd": last[3]},
                    "ratio": ratio_for(wind, d["lat"], d["lon"], d["s"])})
    log(f"{len(out)} stations côtières (paquet)")
    if rows:
        log("  champs disponibles :", sorted((rows[0].get("properties", rows[0])).keys())[:40])
    return out


# ---------------------------------------------------------------- Main
def main():
    OUT.mkdir(parents=True, exist_ok=True)
    previous = None
    pages = os.environ.get("PAGES_URL")
    if pages:
        try:
            previous = S.get(pages, timeout=60).json()
        except Exception:  # première publication
            previous = None
    run = latest_run()
    if run is None and previous is None:
        raise SystemExit("Aucun run AROME disponible")
    if previous and previous.get("run") == run:
        log(f"Run {run} déjà traité : seules les stations sont rafraîchies")
        wind = {k: previous[k] for k in ("times", "grid", "ws", "wg", "wd", "rr", "vars") if k in previous}
    elif run:
        log(f"Run AROME {run}")
        wind = build_grid(run)
    else:
        run = previous["run"]
        wind = {k: previous[k] for k in ("times", "grid", "ws", "wg", "wd", "rr", "vars") if k in previous}
    try:
        st = stations(os.environ.get("MF_API_KEY"), wind)
    except Exception as e:  # les mesures ne doivent jamais bloquer la prévision
        log(f"Stations indisponibles : {e}")
        st = []
    data = {"version": 1, "model": "Météo-France AROME Outre-mer INDIEN 0,025°", "run": run,
            "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"), **wind, "stations": st,
            "licence": "Données Météo-France — Licence Ouverte Etalab 2.0"}
    (OUT / "forecast.json").write_text(json.dumps(data, separators=(",", ":"), allow_nan=False))
    log(f"forecast.json : {(OUT / 'forecast.json').stat().st_size / 1e6:.1f} Mo")


if __name__ == "__main__":
    main()
