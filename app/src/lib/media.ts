import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** Prend ou choisit une photo / vidéo et la copie dans le stockage de l'appli (survit au nettoyage du cache). */
export async function pickMedia(source: 'camera' | 'library'): Promise<{ uri: string; type: 'image' | 'video' } | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(source === 'camera' ? 'Accès à l\'appareil photo refusé' : 'Accès aux photos refusé');
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images', 'videos'], quality: 0.8, videoMaxDuration: 60 };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const dir = new Directory(Paths.document, 'prises');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const ext = (a.uri.split('.').pop() || (a.type === 'video' ? 'mp4' : 'jpg')).split('?')[0];
  const dest = new File(dir, `${Date.now()}.${ext}`);
  await new File(a.uri).copy(dest);
  return { uri: dest.uri, type: a.type === 'video' ? 'video' : 'image' };
}

export function deleteMedia(uri?: string) {
  if (!uri) return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* déjà supprimé */ }
}
