import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import Icon from '@/components/Icon';
import { Button, Card, Screen, Segmented, Txt } from '@/components/ui';
import type { Technique } from '@/lib/conditions';
import { RELATION_LABEL } from '@/lib/geo';
import { useStore, uid } from '@/lib/store';
import { C, F } from '@/lib/theme';
import { snapshotConditions } from '@/lib/useForecast';

export default function NewSession() {
  const { spot, technique, upsertSession } = useStore();
  const [tech, setTech] = useState<Technique>(technique);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    const cond = await snapshotConditions(spot, tech).catch(() => undefined);
    upsertSession({ id: uid(), spotKey: spot.key, spotName: spot.name, lat: spot.lat, lon: spot.lon, technique: tech, start: Date.now(), catches: [], cond });
    setBusy(false);
    router.back();
  };

  return (
    <Screen title="Nouvelle sortie" subtitle={spot.town} right={<Pressable onPress={() => router.back()} hitSlop={12}><Icon name="close" color={C.sub} /></Pressable>}>
      <Card onPress={() => router.push('/spots')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="pin" color={C.good} />
        <View style={{ flex: 1 }}><Txt style={{ color: C.sub, fontSize: 13 }}>Spot</Txt><Txt style={{ fontFamily: F.semi, fontSize: 17 }}>{spot.name}</Txt></View>
        <Icon name="chevron" color={C.sub} />
      </Card>
      <Segmented<Technique> value={tech} onChange={setTech} options={[{ value: 'surf', label: 'Surfcasting' }, { value: 'traine', label: 'Petite traîne' }]} />
      {spot.forbidden ? <Txt style={{ color: C.bad }}>Pêche interdite sur ce secteur.</Txt> : null}
      <Txt style={{ color: C.sub }}>Au démarrage, l'appli enregistre le vent, son orientation par rapport à la côte, l'état de la mer, la lumière et la lune. Terminez la sortie même sans prise.</Txt>
      {busy ? <ActivityIndicator color={C.good} /> : <Button label="Je commence à pêcher" icon="fish" onPress={start} disabled={!!spot.forbidden} />}
      <Txt style={{ color: C.faint, fontSize: 12 }}>Orientation : {Object.values(RELATION_LABEL).join(' · ')}</Txt>
    </Screen>
  );
}
