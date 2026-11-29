// Identité visuelle : océan de nuit, verre dépoli, accents turquoise / ambre / corail.
export const C = {
  bg: '#06131F',
  bg2: '#0A1E2E',
  card: 'rgba(255,255,255,0.06)',
  cardSolid: '#0F2738',
  stroke: 'rgba(255,255,255,0.10)',
  text: '#EAF4FA',
  sub: '#8FA9BB',
  faint: '#5B7487',
  good: '#2EE6C5',
  ok: '#FFC85C',
  bad: '#FF6B6B',
  danger: '#FF3B5C',
  forbidden: '#7A8794',
  sea: '#1BA7D9',
  sand: '#F3D9A4',
  white: '#FFFFFF',
};

export const F = {
  light: 'Outfit_300Light',
  reg: 'Outfit_400Regular',
  med: 'Outfit_500Medium',
  semi: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  black: 'Outfit_800ExtraBold',
};

export const R = { s: 10, m: 16, l: 24, xl: 32 };

export const verdictColor = (v: string) =>
  v === 'favorable' ? C.good : v === 'correct' ? C.ok : v === 'defavorable' ? C.bad : v === 'dangereux' ? C.danger : C.forbidden;

export const verdictLabel: Record<string, string> = {
  favorable: 'Favorable',
  correct: 'Correct',
  defavorable: 'Défavorable',
  dangereux: 'Dangereux',
  interdit: 'Interdit',
};

// Couleur d'un vent (km/h) — échelle lisible au soleil
export const windColor = (k: number | null | undefined) => {
  if (k == null) return C.faint;
  if (k < 10) return '#2EE6C5';
  if (k < 18) return '#7BE36B';
  if (k < 25) return '#FFC85C';
  if (k < 35) return '#FF8A4C';
  return '#FF3B5C';
};
