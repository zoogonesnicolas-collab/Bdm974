import { confirmAction, notify } from '@/lib/dialog';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import Icon from '@/components/Icon';
import { Button, Card, Field, Screen, Txt } from '@/components/ui';
import { pickMedia } from '@/lib/media';
import { SPECIES } from '@/lib/spots';
import { useStore, uid } from '@/lib/store';
import { C, F } from '@/lib/theme';

export default function NewCatch() {
  const { session: sid } = useLocalSearchParams<{ session: string }>();
  const { sessions, upsertSession } = useStore();
  const s = sessions.find(x => x.id === sid);
  const [species, setSpecies] = useState(SPECIES[0]);
  const [weight, setWeight] = useState('');
  const [length, setLength] = useState('');
  const [bait, setBait] = useState('');
  const [released, setReleased] = useState(false);
  const [shared, setShared] = useState(false);
  const [media, setMedia] = useState<{ uri: string; type: 'image' | 'video' } | null>(null);

  const pick = async (src: 'camera' | 'library') => {
    try { const m = await pickMedia(src); if (m) setMedia(m); } catch (e) { notify('Média', String((e as Error).message ?? e)); }
  };
  const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return isNaN(n) ? undefined : n; };
  const save = () => {
    if (!s) return router.back();
    upsertSession({ ...s, catches: [...s.catches, { id: uid(), species, weight: num(weight), length: num(length), bait: bait.trim() || undefined, released, shared, t: Date.now(), mediaUri: media?.uri, mediaType: media?.type }] });
    router.back();
  };

  return (
    <Screen title="Nouvelle prise" subtitle={s?.spotName ?? ''} right={<Pressable onPress={() => router.back()} hitSlop={12}><Icon name="close" color={C.sub} /></Pressable>}>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {media?.type === 'image' ? <Image source={{ uri: media.uri }} style={{ width: '100%', height: 220 }} contentFit="cover" />
          : <View style={{ height: 160, alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name={media ? 'camera' : 'fish'} size={34} color={C.sub} /><Txt style={{ color: C.sub }}>{media ? 'Vidéo jointe' : 'Photo ou vidéo de la prise'}</Txt></View>}
        <View style={{ flexDirection: 'row', gap: 10, padding: 12 }}>
          <Button label="Appareil photo" icon="camera" kind="ghost" onPress={() => pick('camera')} style={{ flex: 1 }} />
          <Button label="Galerie" icon="plus" kind="ghost" onPress={() => pick('library')} style={{ flex: 1 }} />
        </View>
      </Card>
      <Txt style={{ color: C.sub, fontSize: 13 }}>Espèce</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SPECIES.map(sp => (
          <Pressable key={sp} onPress={() => setSpecies(sp)} style={{ paddingHorizontal: 12, minHeight: 40, justifyContent: 'center', borderRadius: 12, backgroundColor: species === sp ? C.good : 'rgba(255,255,255,0.07)' }}>
            <Txt style={{ color: species === sp ? C.bg : C.text, fontFamily: F.semi, fontSize: 14 }}>{sp}</Txt>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Poids (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="0,0" /></View>
        <View style={{ flex: 1 }}><Field label="Taille (cm)" value={length} onChangeText={setLength} keyboardType="number-pad" placeholder="0" /></View>
      </View>
      <Field label="Appât / leurre" value={bait} onChangeText={setBait} maxLength={60} placeholder="Ex. calmar, poisson nageur 12 cm" />
      <Row label="Poisson relâché" value={released} onChange={setReleased} />
      <Row label="Partager avec les membres" value={shared} onChange={setShared} />
      <Button label="Enregistrer la prise" icon="fish" onPress={save} />
      <Txt style={{ color: C.faint, fontSize: 12 }}>Tailles minimales et réglementation par espèce : onglet Plus › Règles.</Txt>
    </Screen>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}><Txt>{label}</Txt><Switch value={value} onValueChange={onChange} trackColor={{ true: C.good }} /></View>;
}
