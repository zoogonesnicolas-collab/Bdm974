import { useCallback, useEffect, useState } from 'react';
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
  useEffect(() => {
    setFc(cache.get(spot.key) ?? null);
    const c = cache.get(spot.key);
    if (!c || Date.now() - c.fetchedAt > 15 * 60 * 1000) load();
    const id = setInterval(() => load(), 20 * 60 * 1000);
    return () => clearInterval(id);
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
