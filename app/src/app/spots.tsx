import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Icon from '@/components/Icon';
import { Card, Field, Screen, SectionTitle, Txt } from '@/components/ui';
import { cellIndex, loadWindFile, seaPoint, type WindFile } from '@/lib/forecast';
import { useStore } from '@/lib/store';
import { C, F, windColor } from '@/lib/theme';
import { TYPE_LABEL, type Spot } from '@/lib/spots';

export default function SpotsModal() {
  const { spots, spotKey, setSpotKey } = useStore();
  const [q, setQ] = useState('');
  const [w, setW] = useState<WindFile | null>(null);
  useEffect(() => { loadWindFile().then(setW).catch(() => {}); }, []);

  const now = (s: Spot) => {
    if (!w) return null;
    const p = seaPoint(s); const i = cellIndex(w, p.lat, p.lon); if (i < 0) return null;
    const h = w.times.findIndex(t => t * 1000 > Date.now() - 1800000); if (h < 0) return null;
    return { ws: w.ws[i]?.[h] ?? null, wd: w.wd[i]?.[h] ?? null };
  };
  const list = useMemo(() => spots.filter(s => (s.name + ' ' + s.town).toLowerCase().includes(q.toLowerCase())), [spots, q]);
  const mine = list.filter(s => s.user), ref = list.filter(s => !s.user);

  const Row = ({ s }: { s: Spot }) => {
    const n = now(s);
    return (
      <Card onPress={() => { setSpotKey(s.key); router.back(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderColor: s.key === spotKey ? C.good : C.stroke }}>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: F.semi, fontSize: 16 }}>{s.name}</Txt>
          <Txt style={{ color: s.forbidden ? C.bad : C.sub, fontSize: 13 }}>{s.forbidden ? 'Pêche interdite' : `${s.town} · ${TYPE_LABEL[s.type]}${s.rnmr ? ' · Réserve marine' : ''}`}</Txt>
        </View>
        {n?.ws != null ? (
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
            <Svg width={16} height={16} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${((n.wd ?? 0) + 180) % 360}deg` }] }}><Path d="M12 3l6 10h-4v8h-4v-8H6z" fill={windColor(n.ws)} /></Svg>
            <Txt style={{ fontFamily: F.bold, color: windColor(n.ws) }}>{n.ws}</Txt>
          </View>
        ) : null}
      </Card>
    );
  };

  return (
    <Screen title="Spots" subtitle="Choisir un coin de pêche" right={
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fermer"><Icon name="close" color={C.sub} /></Pressable>}>
      <Field label="Rechercher" value={q} onChangeText={setQ} placeholder="Commune ou nom du spot" />
      <Card onPress={() => router.push('/nouveau-spot')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="plus" color={C.good} /><Txt style={{ fontFamily: F.semi, color: C.good }}>Enregistrer un spot à ma position GPS</Txt>
      </Card>
      {mine.length ? <><SectionTitle>Mes spots</SectionTitle>{mine.map(s => <Row key={s.key} s={s} />)}</> : null}
      <SectionTitle>Spots de référence</SectionTitle>
      {ref.map(s => <Row key={s.key} s={s} />)}
      <Txt style={{ color: C.faint, fontSize: 12 }}>Vent actuel AROME au bord de l'eau, avant recalage. Positions des spots de référence approximatives.</Txt>
    </Screen>
  );
}
