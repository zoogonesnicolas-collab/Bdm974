// Dates à l'heure de La Réunion (UTC+4, sans heure d'été) — indépendant du fuseau du téléphone.
const H = 3600000;
const loc = (t: number) => new Date(t + 4 * H);
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const DAYS_L = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export const hm = (t: number) => { const d = loc(t); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
export const dayShort = (t: number) => { const d = loc(t); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`; };
export const dayLong = (t: number) => { const d = loc(t); return `${DAYS_L[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const dayKey = (t: number) => loc(t).toISOString().slice(0, 10);
export const isToday = (t: number) => dayKey(t) === dayKey(Date.now());
export const relDay = (t: number) => {
  const k = dayKey(t), today = dayKey(Date.now()), tom = dayKey(Date.now() + 24 * H);
  return k === today ? "Aujourd'hui" : k === tom ? 'Demain' : dayLong(t);
};
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `il y a ${h} h` : `le ${dayShort(t)}`;
};
export const duration = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
export const km = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
