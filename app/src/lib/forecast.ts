import AsyncStorage from '@react-native-async-storage/async-storage';
import { CONFIG, isConfigured } from './config';
import { distance, offset } from './geo';
import type { Spot } from './spots';

/* ------------------------------------------------------------------
   Format produit par le service de calcul (pipeline/build_wind.py)
   ------------------------------------------------------------------ */
export interface StationObs { t: number; ff: number | null; fx: number | null; dd: number | null }
export interface Station {
  id: string; name: string; lat: number; lon: number; alt: number | null;
  last: StationObs | null;      // dernière mesure (vent moyen 10 min, rafale, direction) en km/h
  ratio: number | null;         // vent mesuré / vent AROME sur la dernière heure
}
export interface WindFile {
  version: number; model: string; run: string; generated: string;
  times: number[];              // secondes UTC, pas horaire
  grid: { lat0: number; lon0: number; dlat: number; dlon: number; nlat: number; nlon: number };
  ws: (number | null)[][];      // [cellule][heure] km/h
  wg: (number | null)[][];      // rafales km/h
  wd: (number | null)[][];      // direction d'où vient le vent, degrés
  rr?: (number | null)[][];     // pluie mm/h
  stations: Station[];
}

export interface Hour {
  t: number;                    // ms UTC
  ws: number | null; wg: number | null; wd: number | null;
  rain: number | null;
  hs: number | null; tp: number | null;   // état de mer (secondaire, sécurité)
  cv: number | null; cd: number | null;   // courant au large : vitesse km/h, direction vers laquelle il porte
  src: 'AROME' | 'ECMWF';
  corrected: boolean;
}

export interface SpotForecast {
  spotKey: string;
  hours: Hour[];
  station: (Station & { dist: number }) | null;
  correction: number | null;    // facteur appliqué à l'heure courante
  aromeRun: string | null;
  generated: string | null;     // heure de calcul du fichier par le service
  fetchedAt: number;
  warnings: string[];
}

const fetchJSON = async <T,>(url: string, ms = 15000): Promise<T> => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()) as T;
  } finally { clearTimeout(timer); }
};

let windCache: { at: number; data: WindFile } | null = null;
export async function loadWindFile(force = false): Promise<WindFile | null> {
  if (!isConfigured(CONFIG.forecastUrl)) return null;
  if (!force && windCache && Date.now() - windCache.at < 10 * 60 * 1000) return windCache.data;
  try {
    const data = await fetchJSON<WindFile>(CONFIG.forecastUrl + '?t=' + Math.floor(Date.now() / 600000));
    windCache = { at: Date.now(), data };
    AsyncStorage.setItem('windfile', JSON.stringify(data)).catch(() => {});
    return data;
  } catch {
    const s = await AsyncStorage.getItem('windfile').catch(() => null);
    return s ? (JSON.parse(s) as WindFile) : null;
  }
}

/** Point de calcul : 1,2 km côté large, pour représenter le vent au bord de l'eau et non sur les terres. */
export const seaPoint = (s: Spot) => offset(s.lat, s.lon, s.sea, 1200);

export function cellIndex(w: WindFile, lat: number, lon: number) {
  const g = w.grid;
  const i = Math.round((lat - g.lat0) / g.dlat), j = Math.round((lon - g.lon0) / g.dlon);
  if (i < 0 || j < 0 || i >= g.nlat || j >= g.nlon) return -1;
  return i * g.nlon + j;
}

/** Recalage sur la station côtière la plus proche : l'écart mesuré se résorbe en ~6 h. */
export function correctionAt(ratio: number | null, hoursAhead: number) {
  if (ratio == null || !isFinite(ratio)) return 1;
  const r = Math.max(0.5, Math.min(1.6, ratio));
  return 1 + (r - 1) * Math.exp(-Math.max(0, hoursAhead) / 6);
}

export function nearestStation(w: WindFile | null, s: Spot) {
  if (!w) return null;
  let best: (Station & { dist: number }) | null = null;
  for (const st of w.stations) {
    if (st.alt != null && st.alt > 80) continue;            // stations de littoral uniquement
    const d = distance(s, st);
    if (d <= 15000 && (!best || d < best.dist)) best = { ...st, dist: d };
  }
  return best;
}

type OM = { hourly: Record<string, (number | null)[]> & { time: number[] } };

export async function loadSpotForecast(spot: Spot, force = false): Promise<SpotForecast> {
  const warnings: string[] = [];
  const p = seaPoint(spot);
  const now = Date.now();
  const wfile = await loadWindFile(force);
  const hours = new Map<number, Hour>();
  let station: SpotForecast['station'] = null;
  let correction: number | null = null;

  // 1) AROME Outre-mer 2,5 km (service de calcul), recalé sur la station la plus proche
  if (wfile) {
    const idx = cellIndex(wfile, p.lat, p.lon);
    station = nearestStation(wfile, spot);
    const ratio = station?.ratio ?? null;
    if (idx >= 0) {
      wfile.times.forEach((ts, h) => {
        const t = ts * 1000;
        const ahead = (t - now) / 3600000;
        const f = t >= now - 3600000 ? correctionAt(ratio, ahead) : 1;
        const ws = wfile.ws[idx]?.[h] ?? null, wg = wfile.wg[idx]?.[h] ?? null;
        hours.set(t, {
          t, ws: ws == null ? null : Math.round(ws * f), wg: wg == null ? null : Math.round(wg * f),
          wd: wfile.wd[idx]?.[h] ?? null, rain: wfile.rr?.[idx]?.[h] ?? null,
          hs: null, tp: null, cv: null, cd: null, src: 'AROME', corrected: f !== 1,
        });
      });
      correction = ratio == null ? null : correctionAt(ratio, 0);
    } else warnings.push('Spot hors de la grille AROME');
    if (Date.now() - Date.parse(wfile.generated) > 8 * 3600000) warnings.push('Prévision AROME de plus de 8 h');
  } else warnings.push('Service AROME non joignable : modèle européen ECMWF 9 km en secours');

  // 2) ECMWF IFS 9 km : complète au-delà de 48 h (ou remplace si AROME indisponible)
  const common = `&timezone=UTC&timeformat=unixtime&forecast_days=7&wind_speed_unit=kmh`;
  const [wx, sea] = await Promise.allSettled([
    fetchJSON<OM>(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(4)}&longitude=${p.lon.toFixed(4)}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation&models=ecmwf_ifs${common}`),
    fetchJSON<OM>(`https://marine-api.open-meteo.com/v1/marine?latitude=${offset(spot.lat, spot.lon, spot.sea, 2500).lat.toFixed(4)}&longitude=${offset(spot.lat, spot.lon, spot.sea, 2500).lon.toFixed(4)}&hourly=wave_height,wave_period,ocean_current_velocity,ocean_current_direction&cell_selection=sea${common}`),
  ]);
  if (wx.status === 'fulfilled') {
    const H = wx.value.hourly;
    H.time.forEach((ts, i) => {
      const t = ts * 1000;
      if (hours.has(t)) { const h = hours.get(t)!; if (h.rain == null) h.rain = H.precipitation?.[i] ?? null; return; }
      hours.set(t, { t, ws: H.wind_speed_10m?.[i] != null ? Math.round(H.wind_speed_10m[i]!) : null, wg: H.wind_gusts_10m?.[i] != null ? Math.round(H.wind_gusts_10m[i]!) : null, wd: H.wind_direction_10m?.[i] ?? null, rain: H.precipitation?.[i] ?? null, hs: null, tp: null, cv: null, cd: null, src: 'ECMWF', corrected: false });
    });
  } else if (!wfile) warnings.push('Aucune source de vent joignable');
  if (sea.status === 'fulfilled') {
    const M = sea.value.hourly;
    M.time.forEach((ts, i) => { const h = hours.get(ts * 1000); if (h) { h.hs = M.wave_height?.[i] ?? null; h.tp = M.wave_period?.[i] ?? null; h.cv = M.ocean_current_velocity?.[i] ?? null; h.cd = M.ocean_current_direction?.[i] ?? null; } });
  }
  const list = [...hours.values()].filter(h => h.t >= now - 2 * 3600000).sort((a, b) => a.t - b.t);
  const out: SpotForecast = { spotKey: spot.key, hours: list, station, correction, aromeRun: wfile?.run ?? null, generated: wfile?.generated ?? null, fetchedAt: now, warnings };
  if (list.length) AsyncStorage.setItem('fc:' + spot.key, JSON.stringify(out)).catch(() => {});
  else {
    const s = await AsyncStorage.getItem('fc:' + spot.key).catch(() => null);
    if (s) { const old = JSON.parse(s) as SpotForecast; old.warnings = ['Hors ligne : dernière prévision enregistrée']; return old; }
  }
  return out;
}

/** Vent « maintenant » sur un spot, calculé exactement comme l'écran Vent (même heure, même recalage station).
    À utiliser partout (carte, liste des spots) pour que tous les écrans affichent la même valeur. */
export function windNow(w: WindFile | null, s: Spot): { ws: number | null; wg: number | null; wd: number | null; corrected: boolean } | null {
  if (!w) return null;
  const p = seaPoint(s); const i = cellIndex(w, p.lat, p.lon); if (i < 0) return null;
  const h = w.times.findIndex(t => t * 1000 > Date.now() - 30 * 60 * 1000); if (h < 0) return null;
  const st = nearestStation(w, s);
  const f = correctionAt(st?.ratio ?? null, (w.times[h] * 1000 - Date.now()) / 3600000);
  const ws = w.ws[i]?.[h] ?? null, wg = w.wg[i]?.[h] ?? null;
  return { ws: ws == null ? null : Math.round(ws * f), wg: wg == null ? null : Math.round(wg * f), wd: w.wd[i]?.[h] ?? null, corrected: f !== 1 };
}
