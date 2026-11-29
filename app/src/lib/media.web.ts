import * as ImagePicker from 'expo-image-picker';

/* Version navigateur : la photo est réduite et gardée sur l'appareil (stockage du navigateur).
   Les vidéos sont jointes pour la session en cours uniquement (trop lourdes pour le stockage du navigateur). */
export async function pickMedia(_source: 'camera' | 'library'): Promise<{ uri: string; type: 'image' | 'video' } | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.6, base64: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  if (a.type === 'video') return { uri: a.uri, type: 'video' };
  return { uri: await shrink(a.uri, 1280), type: 'image' };
}

function shrink(src: string, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = reject; img.src = src;
  });
}

export function deleteMedia(_uri?: string) { /* rien à supprimer : la photo vit dans l'enregistrement */ }
