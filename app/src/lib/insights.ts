import type { Session } from './store';
import { RELATION_LABEL } from './geo';

/* Recensement et « ce qui marche » à partir des sorties réelles.
   Mesure : prises par heure de pêche (CPUE). Les sorties bredouilles comptent : sans elles, tout indice est biaisé. */
export interface Bin { label: string; sessions: number; hours: number; catches: number; cpue: number }

const hoursOf = (s: Session) => Math.max(0.25, ((s.end ?? s.start) - s.start) / 3600000);

export function summary(sessions: Session[]) {
  const done = sessions.filter(s => s.end);
  const hours = done.reduce((a, s) => a + hoursOf(s), 0);
  const catches = done.reduce((a, s) => a + s.catches.length, 0);
  const blank = done.filter(s => s.catches.length === 0).length;
  const species: Record<string, { n: number; kg: number; max: number; rel: number }> = {};
  done.forEach(s => s.catches.forEach(c => {
    const o = (species[c.species] ??= { n: 0, kg: 0, max: 0, rel: 0 });
    o.n++; o.kg += c.weight ?? 0; o.max = Math.max(o.max, c.weight ?? 0); if (c.released) o.rel++;
  }));
  return { sessions: done.length, hours, catches, blank, cpue: hours ? catches / hours : 0, species: Object.entries(species).sort((a, b) => b[1].n - a[1].n) };
}

function bin(sessions: Session[], key: (s: Session) => string | null): Bin[] {
  const m: Record<string, Bin> = {};
  sessions.filter(s => s.end && s.cond).forEach(s => {
    const k = key(s); if (!k) return;
    const b = (m[k] ??= { label: k, sessions: 0, hours: 0, catches: 0, cpue: 0 });
    b.sessions++; b.hours += hoursOf(s); b.catches += s.catches.length;
  });
  return Object.values(m).map(b => ({ ...b, cpue: b.hours ? b.catches / b.hours : 0 })).sort((a, b) => b.cpue - a.cpue);
}

export const byWind = (s: Session[]) => bin(s, x => x.cond?.ws == null ? null : x.cond.ws < 10 ? 'Vent < 10 km/h' : x.cond.ws < 18 ? 'Vent 10–18 km/h' : x.cond.ws < 25 ? 'Vent 18–25 km/h' : 'Vent > 25 km/h');
export const byRelation = (s: Session[]) => bin(s, x => (x.cond?.relation ? RELATION_LABEL[x.cond.relation] : null));
export const byLight = (s: Session[]) => bin(s, x => ({ aube: 'Aube', crepuscule: 'Crépuscule', nuit: 'Nuit', jour: 'Journée', midi: 'Plein soleil' } as Record<string, string>)[x.cond?.light ?? ''] ?? null);
export const bySea = (s: Session[]) => bin(s, x => x.cond?.hs == null ? null : x.cond.hs < 0.5 ? 'Mer < 0,5 m' : x.cond.hs < 1.5 ? 'Mer 0,5–1,5 m' : 'Mer > 1,5 m');

/** En dessous de ce nombre de sorties, une tendance n'est pas affichée comme fiable. */
export const MIN_SESSIONS = 8;
