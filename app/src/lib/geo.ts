const toR = Math.PI / 180;

export function distance(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000;
  const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Point situé à `dist` mètres dans la direction `bearing` (degrés). */
export function offset(lat: number, lon: number, bearing: number, dist: number) {
  const R = 6371000, d = dist / R, br = bearing * toR, la1 = lat * toR, lo1 = lon * toR;
  const la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(br));
  const lo2 = lo1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2));
  return { lat: la2 / toR, lon: lo2 / toR };
}

export function compass(deg: number | null | undefined) {
  if (deg == null) return '—';
  const d = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  return d[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

/** Écart angulaire absolu 0..180 */
export function angleDiff(a: number, b: number) {
  const d = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return d;
}

export type WindRelation = 'mer' | 'travers-mer' | 'travers' | 'travers-terre' | 'terre';

/** Qualifie le vent par rapport à la côte. windFrom = direction d'où vient le vent ; sea = direction du large. */
export function windRelation(windFrom: number, sea: number): WindRelation {
  const d = angleDiff(windFrom, sea); // 0 = vient du large (vent de mer)
  if (d <= 30) return 'mer';
  if (d <= 70) return 'travers-mer';
  if (d < 110) return 'travers';
  if (d < 150) return 'travers-terre';
  return 'terre';
}

export const RELATION_LABEL: Record<WindRelation, string> = {
  mer: 'Vent de mer',
  'travers-mer': 'Travers mer',
  travers: 'Vent de travers',
  'travers-terre': 'Travers terre',
  terre: 'Vent de terre',
};
