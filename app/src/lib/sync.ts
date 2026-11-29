import { File } from 'expo-file-system';
import { getProfile, supabase } from './supabase';
import type { Session } from './store';

/** Envoie une sortie terminée (et ses prises / médias partagés) vers la base des membres. */
export async function syncSession(s: Session): Promise<boolean> {
  if (!supabase || !s.end) return false;
  const prof = await getProfile();
  if (!prof?.approved) return false;
  const { error } = await supabase.from('sessions').upsert({
    id: s.id, spot_key: s.spotKey, spot_name: s.spotName, lat: s.lat, lon: s.lon, technique: s.technique,
    started_at: new Date(s.start).toISOString(), ended_at: new Date(s.end).toISOString(),
    wind_kmh: s.cond?.ws ?? null, gust_kmh: s.cond?.wg ?? null, wind_dir: s.cond?.wd ?? null,
    wind_relation: s.cond?.relation ?? null, wave_m: s.cond?.hs ?? null, light: s.cond?.light ?? null, moon: s.cond?.moon ?? null,
    n_catches: s.catches.length,
  });
  if (error) return false;
  for (const c of s.catches) {
    let media_path: string | null = null;
    if (c.shared && c.mediaUri) {
      try {
        const f = new File(c.mediaUri);
        const ext = c.mediaUri.split('.').pop() ?? 'jpg';
        media_path = `${prof.id}/${c.id}.${ext}`;
        const bytes = await f.bytes();
        const up = await supabase.storage.from('media').upload(media_path, bytes, { contentType: c.mediaType === 'video' ? 'video/mp4' : 'image/jpeg', upsert: true });
        if (up.error) media_path = null;
      } catch { media_path = null; }
    }
    await supabase.from('catches').upsert({
      id: c.id, session_id: s.id, species: c.species, weight_kg: c.weight ?? null, length_cm: c.length ?? null,
      caught_at: new Date(c.t).toISOString(), bait: c.bait ?? null, released: c.released, shared: !!c.shared,
      spot_name: s.spotName, media_path, media_type: c.mediaType ?? null,
    });
  }
  return true;
}
