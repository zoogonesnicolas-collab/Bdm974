/* Conditions favorables — règles explicites, pas d'« indice » opaque.
   Priorité au vent sur le spot. Chaque heure reçoit un verdict et ses raisons. */
import { windRelation, type WindRelation, RELATION_LABEL } from './geo';
import { sunTimes } from './sun';
import type { Hour } from './forecast';
import type { Spot } from './spots';

export type Technique = 'surf' | 'traine';
export type Verdict = 'favorable' | 'correct' | 'defavorable' | 'dangereux' | 'interdit';
export type Light = 'aube' | 'crepuscule' | 'jour' | 'midi' | 'nuit';

export interface Assessment { verdict: Verdict; plus: string[]; minus: string[]; relation: WindRelation | null; light: Light }

const H = 3600000;
const tzHour = (t: number) => new Date(t + 4 * H).getUTCHours(); // La Réunion = UTC+4, sans heure d'été

export function lightAt(t: number, spot: Spot): Light {
  const s = sunTimes(new Date(t + 4 * H), spot.lat, spot.lon);
  if (Math.abs(t - s.rise) <= 1.5 * H) return 'aube';
  if (Math.abs(t - s.set) <= 1.5 * H) return 'crepuscule';
  if (t < s.rise - 0.5 * H || t > s.set + 0.5 * H) return 'nuit';
  const h = tzHour(t);
  return h >= 11 && h <= 14 ? 'midi' : 'jour';
}

export function assess(h: Hour, spot: Spot, tech: Technique, rain24: number | null): Assessment {
  const plus: string[] = [], minus: string[] = [];
  const light = lightAt(h.t, spot);
  const relation = h.wd != null ? windRelation(h.wd, spot.sea) : null;
  const ws = h.ws, wg = h.wg;

  if (spot.forbidden) return { verdict: 'interdit', plus, minus: ['Pêche interdite sur ce secteur'], relation, light };
  if (spot.rnmr && light === 'nuit') return { verdict: 'interdit', plus, minus: ['Pêche de nuit interdite en Réserve marine'], relation, light };

  // Sécurité d'abord (l'état de mer reste secondaire mais bloquant s'il est dangereux)
  const rocky = spot.type === 'rochers' || spot.type === 'digue';
  if ((h.hs != null && h.hs > (rocky ? 2.2 : 3)) || (h.hs != null && h.tp != null && h.tp >= 14 && h.hs >= (rocky ? 1.3 : 1.8)) || (wg != null && wg > 60)) {
    const why = wg != null && wg > 60 ? `Rafales ${wg} km/h` : h.tp != null && h.tp >= 14 ? `Houle longue ${h.hs?.toFixed(1)} m / ${Math.round(h.tp)} s : séries puissantes` : `Mer forte ${h.hs?.toFixed(1)} m`;
    return { verdict: 'dangereux', plus, minus: [why], relation, light };
  }

  // 1) Vent sur le spot — critère principal
  let windBad = false, windGood = false;
  const lim = tech === 'surf' ? { good: 15, ok: 25 } : { good: 18, ok: 28 };
  if (ws != null) {
    const off = relation === 'terre' || relation === 'travers-terre';
    const on = relation === 'mer' || relation === 'travers-mer';
    if (ws <= lim.good) { windGood = true; plus.push(`Vent faible ${ws} km/h`); }
    else if (ws <= lim.ok) {
      if (off) { windGood = tech === 'surf' && ws <= 20; (windGood ? plus : minus).push(`${ws} km/h de terre${tech === 'surf' ? ' : porte les lancers' : ''}`); }
      else if (on && ws > 20) { windBad = true; minus.push(`${ws} km/h de mer : ligne en ventre, touches illisibles`); }
      else minus.push(`Vent modéré ${ws} km/h${relation ? ' · ' + RELATION_LABEL[relation].toLowerCase() : ''}`);
    } else { windBad = true; minus.push(`Vent fort ${ws} km/h`); }
    if (relation === 'travers' && ws > 15) minus.push('Vent de travers : la ligne dérive');
    if (wg != null && ws != null && wg - ws > 20) minus.push(`Rafales irrégulières (${wg} km/h)`);
  } else minus.push('Vent indisponible');

  // 2) Lumière
  if (light === 'aube' || light === 'crepuscule') plus.push(light === 'aube' ? 'Aube : poissons en chasse' : 'Crépuscule : poissons en chasse');
  else if (light === 'nuit') { if (tech === 'surf') plus.push('Nuit : carangues et capitaines au bord'); else minus.push('Nuit : leurre peu efficace'); }
  else if (light === 'midi') minus.push('Plein soleil');

  // 3) Eau (secondaire)
  if (h.hs != null) {
    if (tech === 'surf') {
      if (h.hs >= 0.5 && h.hs <= 1.5) plus.push('Mer formée : eau brassée');
      else if (h.hs < 0.3) minus.push('Mer plate : eau claire');
      else if (h.hs > 2.2) minus.push('Mer agitée : plombs lourds');
    } else {
      if (h.hs <= 1.2) plus.push('Mer maniable pour le leurre');
      else if (h.hs > 1.8) minus.push('Mer agitée sur les postes');
    }
  }
  // 4) Courant au large (modèle Météo-France SMOC ~8 km, indicatif)
  if (h.cv != null) {
    const kn = h.cv / 1.852;
    if (kn >= 1.2) minus.push(tech === 'surf' ? `Courant fort ${kn.toFixed(1)} nœud : la ligne est entraînée` : `Courant fort ${kn.toFixed(1)} nœud`);
    else if (kn >= 0.6 && tech === 'surf') minus.push(`Courant ${kn.toFixed(1)} nœud : plomb grappin conseillé`);
  }
  if (rain24 != null && rain24 > 20 && spot.type === 'embouchure') plus.push('Eaux de crue à l\'embouchure');
  if (h.rain != null && h.rain > 4) minus.push('Forte pluie');

  let verdict: Verdict;
  if (windBad) verdict = 'defavorable';
  else if (tech === 'traine' && light === 'nuit') verdict = 'defavorable';
  else if (minus.length >= 3) verdict = 'defavorable';
  else if (windGood && plus.length >= 2 && minus.length <= 1) verdict = 'favorable';
  else verdict = 'correct';
  return { verdict, plus, minus, relation, light };
}

export interface Window { start: number; end: number; verdict: Verdict; reasons: string[] }

/** Regroupe les heures favorables consécutives (≥ 2 h) en fenêtres. */
export function favorableWindows(hours: Hour[], spot: Spot, tech: Technique): Window[] {
  const out: Window[] = [];
  let cur: Window | null = null;
  hours.forEach((h, i) => {
    const a = assess(h, spot, tech, rain24At(hours, i));
    if (a.verdict === 'favorable') {
      if (cur && h.t - cur.end <= H && h.t - cur.start < 6 * H) { cur.end = h.t; }
      else { cur = { start: h.t, end: h.t, verdict: 'favorable', reasons: a.plus.slice(0, 3) }; out.push(cur); }
    } else cur = null;
  });
  return out.filter(w => w.end - w.start >= H);
}

export function rain24At(hours: Hour[], i: number) {
  let s = 0, n = 0;
  for (let k = i - 1; k >= 0 && hours[i].t - hours[k].t <= 24 * H; k--) { if (hours[k].rain != null) { s += hours[k].rain!; n++; } }
  return n ? s : null;
}
