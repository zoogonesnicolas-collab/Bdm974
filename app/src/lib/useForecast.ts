import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { loadSpotForecast, type SpotForecast } from './forecast';
import { assess, rain24At, type Technique } from './conditions';
import { moon } from './sun';
import type { Spot } from './spots';
import type { Conditions } from './store';

const cache = new Map<string, SpotForecast>();

export function useForecast(spot: Spot) {
  const [fc, setFc] = useState<SpotForecast | null>(cache.get(spot.key) ?? null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async (force = false) => {
    setLoading(true);
    try { const f = await loadSpotForecast(spot, force); cache.set(spot.key, f); setFc(f); }
    finally { setLoading(false); }
  }, [spot]);
  const last = useRef(0);
  useEffect(() => {
    setFc(cache.get(spot.key) ?? null);
    const c = cache.get(spot.key);
    const stale = () => { const x = cache.get(spot.key); return !x || Date.now() - x.fetchedAt > 10 * 60 * 1000; };
    if (stale()) load(true);
    // Rafraîchit à chaque retour dans l'appli (écran rallumé, appli rouverte) et toutes les 10 min
    const sub = AppState.addEventListener('change', st => { if (st === 'active' && stale() && Date.now() - last.current > 30000) { last.current = Date.now(); load(true); } });
    const id = setInterval(() => load(true), 10 * 60 * 1000);
    return () => { clearInterval(id); sub.remove(); void c; };
  }, [spot.key, load]);
  return { fc, loading, reload: () => load(true) };
}

export const nowIndex = (fc: SpotForecast | null) => {
  if (!fc) return 0;
  const i = fc.hours.findIndex(h => h.t > Date.now() - 30 * 60 * 1000);
  return Math.max(0, i);
};

/** Instantané des conditions à enregistrer avec une sortie ou un avis. */
export async function snapshotConditions(spot: Spot, tech: Technique): Promise<Conditions | undefined> {
  let fc = cache.get(spot.key);
  if (!fc || Date.now() - fc.fetchedAt > 60 * 60 * 1000) {
    try { fc = await loadSpotForecast(spot); cache.set(spot.key, fc); } catch { return undefined; }
  }
  const i = nowIndex(fc), h = fc.hours[i];
  if (!h) return undefined;
  const a = assess(h, spot, tech, rain24At(fc.hours, i));
  return { ws: h.ws, wg: h.wg, wd: h.wd, relation: a.relation, hs: h.hs, light: a.light, moon: moon(h.t).name };
}

export const verdictAtStart = (spot: Spot, tech: Technique) => {
  const fc = cache.get(spot.key); if (!fc) return null;
  const i = nowIndex(fc); const h = fc.hours[i]; if (!h) return null;
  return assess(h, spot, tech, rain24At(fc.hours, i)).verdict;
};
