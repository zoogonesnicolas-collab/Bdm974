export type SpotType = 'sable' | 'galets' | 'rochers' | 'embouchure' | 'digue';

export interface Spot {
  key: string;
  name: string;
  town: string;
  lat: number;
  lon: number;
  /** Direction du large en degrés (0 = nord). Sert à qualifier le vent (de mer / de terre). */
  sea: number;
  type: SpotType;
  rnmr?: boolean;
  forbidden?: boolean;
  user?: boolean;
  notes?: string;
  shared?: boolean;
}

/* Spots de référence — coordonnées APPROXIMATIVES à recaler sur le terrain.
   rnmr : dans / en bordure de la Réserve naturelle marine (vérifier le zonage).
   forbidden : pêche interdite. */
export const PRESET_SPOTS: Spot[] = [
  { key: 'butor', name: 'Le Butor', town: 'Saint-Denis', lat: -20.8744, lon: 55.443, sea: 0, type: 'galets' },
  { key: 'pluies', name: 'Embouchure Rivière des Pluies', town: 'Sainte-Marie', lat: -20.889, lon: 55.5135, sea: 20, type: 'embouchure' },
  { key: 'bocage', name: 'Le Bocage', town: 'Sainte-Suzanne', lat: -20.903, lon: 55.615, sea: 30, type: 'galets' },
  { key: 'boisrouge', name: 'Bois-Rouge', town: 'Saint-André', lat: -20.9105, lon: 55.648, sea: 45, type: 'sable' },
  { key: 'marsouins', name: 'Embouchure des Marsouins', town: 'Saint-Benoît', lat: -21.0325, lon: 55.723, sea: 75, type: 'embouchure' },
  { key: 'capmechant', name: 'Cap Méchant', town: 'Saint-Philippe', lat: -21.3735, lon: 55.731, sea: 160, type: 'rochers' },
  { key: 'langevin', name: 'Embouchure Langevin', town: 'Saint-Joseph', lat: -21.385, lon: 55.6445, sea: 180, type: 'embouchure' },
  { key: 'terresainte', name: 'Terre Sainte', town: 'Saint-Pierre', lat: -21.347, lon: 55.487, sea: 185, type: 'galets' },
  { key: 'stetienne', name: 'Embouchure Saint-Étienne', town: 'Saint-Louis', lat: -21.293, lon: 55.397, sea: 220, type: 'embouchure' },
  { key: 'etangsale', name: 'Plage de sable noir', town: "L'Étang-Salé", lat: -21.2665, lon: 55.334, sea: 250, type: 'sable', rnmr: true },
  { key: 'baiestpaul', name: 'Baie de Saint-Paul', town: 'Saint-Paul', lat: -21.005, lon: 55.272, sea: 290, type: 'sable' },
  { key: 'galets', name: 'Embouchure Rivière des Galets', town: 'Le Port', lat: -20.937, lon: 55.288, sea: 300, type: 'embouchure' },
  { key: 'nrl', name: 'Nouvelle route du littoral', town: 'La Possession', lat: -20.905, lon: 55.38, sea: 0, type: 'digue', forbidden: true },
];

export const SPECIES = [
  'Carangue gros tête', 'Carangue bleue', 'Carangue (autre)', 'Capitaine', 'Bec de cane', 'Mulet', 'Rouget',
  'Thazard', 'Bonite', 'Bécune / barracuda', 'Sabre', 'Raie', 'Murène', 'Autre',
];

export const TYPE_LABEL: Record<SpotType, string> = {
  sable: 'Plage de sable', galets: 'Galets', rochers: 'Rochers', embouchure: 'Embouchure', digue: 'Digue',
};
