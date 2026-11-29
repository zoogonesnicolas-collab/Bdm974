import { offset } from './geo';
import type { Spot } from './spots';

/* Profil du fond depuis le bord : distance (m) à laquelle la ligne de lancer, tirée du spot vers le large,
   croise chaque isobathe. Calcul local en mètres (projection équirectangulaire, suffisante sur 500 m). */
type Line = { type: 'Feature'; properties: { depth: number }; geometry: { type: 'LineString'; coordinates: number[][] } };
export interface Crossing { depth: number; dist: number }

export function profileAlong(features: Line[], spot: Spot, maxDist = 400): Crossing[] {
  const k = Math.cos((spot.lat * Math.PI) / 180) * 111320, m = 110540;
  const P = (lon: number, lat: number) => [(lon - spot.lon) * k, (lat - spot.lat) * m];
  const end = offset(spot.lat, spot.lon, spot.sea, maxDist);
  const [ex, ey] = P(end.lon, end.lat);
  const pad = 0.006; // ~650 m
  const best = new Map<number, number>();
  for (const f of features) {
    const c = f.geometry?.coordinates; if (!c || c.length < 2) continue;
    let near = false;
    for (let i = 0; i < c.length; i += Math.max(1, Math.floor(c.length / 20))) if (Math.abs(c[i][0] - spot.lon) < pad && Math.abs(c[i][1] - spot.lat) < pad) { near = true; break; }
    if (!near) continue;
    for (let i = 1; i < c.length; i++) {
      const [ax, ay] = P(c[i - 1][0], c[i - 1][1]), [bx, by] = P(c[i][0], c[i][1]);
      const d = ex * (by - ay) - ey * (bx - ax);
      if (Math.abs(d) < 1e-9) continue;
      const t = (ax * (by - ay) - ay * (bx - ax)) / d;          // position sur la ligne de lancer (0..1)
      const u = (ax * ey - ay * ex) / d;                          // position sur le segment d'isobathe (0..1)
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
        const dist = Math.round(t * maxDist), dep = f.properties.depth;
        if (!best.has(dep) || dist < best.get(dep)!) best.set(dep, dist);
      }
    }
  }
  return [...best.entries()].map(([depth, dist]) => ({ depth, dist })).sort((a, b) => a.dist - b.dist);
}
