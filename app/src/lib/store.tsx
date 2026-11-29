import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PRESET_SPOTS, type Spot } from './spots';
import type { Technique, Light } from './conditions';
import type { WindRelation } from './geo';

export interface Catch {
  id: string; species: string; weight?: number; length?: number; released: boolean;
  t: number; bait?: string; mediaUri?: string; mediaType?: 'image' | 'video'; shared?: boolean;
}
export interface Conditions { ws: number | null; wg: number | null; wd: number | null; relation: WindRelation | null; hs: number | null; light: Light; moon: string }
/** Une sortie : indispensable pour un indice honnête (les bredouilles comptent). */
export interface Session {
  id: string; spotKey: string; spotName: string; lat: number; lon: number; technique: Technique;
  start: number; end?: number; catches: Catch[]; cond?: Conditions; notes?: string; synced?: boolean;
}
export interface Report { id: string; spotKey: string; rating: number; text: string; t: number; cond?: Conditions }

interface State {
  ready: boolean;
  userSpots: Spot[]; sessions: Session[]; reports: Report[];
  spotKey: string; technique: Technique;
}
interface Api extends State {
  spots: Spot[]; spot: Spot;
  setSpotKey: (k: string) => void; setTechnique: (t: Technique) => void;
  addSpot: (s: Spot) => void; removeSpot: (key: string) => void;
  upsertSession: (s: Session) => void; removeSession: (id: string) => void;
  addReport: (r: Report) => void;
}

const Ctx = createContext<Api | null>(null);
const KEY = 'bdm974:v2';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<State>({ ready: false, userSpots: [], sessions: [], reports: [], spotKey: 'butor', technique: 'surf' });

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => {
      const saved = v ? (JSON.parse(v) as Partial<State>) : {};
      setSt(s => ({ ...s, ...saved, ready: true }));
    }).catch(() => setSt(s => ({ ...s, ready: true })));
  }, []);
  useEffect(() => {
    if (!st.ready) return;
    const { ready, ...rest } = st;
    AsyncStorage.setItem(KEY, JSON.stringify(rest)).catch(() => {});
  }, [st]);

  const patch = useCallback((p: Partial<State> | ((s: State) => Partial<State>)) => setSt(s => ({ ...s, ...(typeof p === 'function' ? p(s) : p) })), []);
  const spots = useMemo(() => [...st.userSpots, ...PRESET_SPOTS], [st.userSpots]);
  const spot = spots.find(s => s.key === st.spotKey) ?? PRESET_SPOTS[0];

  const api: Api = {
    ...st, spots, spot,
    setSpotKey: k => patch({ spotKey: k }),
    setTechnique: t => patch({ technique: t }),
    addSpot: s => patch(x => ({ userSpots: [s, ...x.userSpots.filter(u => u.key !== s.key)] })),
    removeSpot: key => patch(x => ({ userSpots: x.userSpots.filter(u => u.key !== key), spotKey: x.spotKey === key ? 'butor' : x.spotKey })),
    upsertSession: s => patch(x => ({ sessions: [s, ...x.sessions.filter(u => u.id !== s.id)].sort((a, b) => b.start - a.start) })),
    removeSession: id => patch(x => ({ sessions: x.sessions.filter(u => u.id !== id) })),
    addReport: r => patch(x => ({ reports: [r, ...x.reports] })),
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider manquant');
  return v;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
