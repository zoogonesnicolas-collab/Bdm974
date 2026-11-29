import { confirmAction, notify } from '@/lib/dialog';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Switch, View } from 'react-native';
import Icon from '@/components/Icon';
import { Button, Card, Field, Screen, Txt } from '@/components/ui';
import { distance } from '@/lib/geo';
import { useStore, uid } from '@/lib/store';
import { C, F } from '@/lib/theme';
import { PRESET_SPOTS, TYPE_LABEL, type SpotType } from '@/lib/spots';

const DIRS = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]] as const;

export default function NewSpot() {
  const p = useLocalSearchParams<{ lat?: string; lon?: string }>();
  const { addSpot, setSpotKey } = useStore();
  const [lat, setLat] = useState(p.lat ? Number(p.lat) : null as number | null);
  const [lon, setLon] = useState(p.lon ? Number(p.lon) : null as number | null);
  const [acc, setAcc] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<SpotType>('galets');
  const [sea, setSea] = useState(0);
  const [notes, setNotes] = useState('');
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);

  const locate = async () => {
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { notify('Position', 'Autorisez la localisation dans les réglages du téléphone.'); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      setLat(pos.coords.latitude); setLon(pos.coords.longitude); setAcc(pos.coords.accuracy ?? null);
    } catch (e) { notify('Position', String(e)); } finally { setBusy(false); }
  };
  useEffect(() => { if (lat == null) locate(); }, []);
  // Orientation par défaut : celle du spot de référence le plus proche
  useEffect(() => {
    if (lat == null || lon == null) return;
    const near = [...PRESET_SPOTS].sort((a, b) => distance(a, { lat, lon }) - distance(b, { lat, lon }))[0];
    setSea(Math.round(near.sea / 45) * 45 % 360);
  }, [lat, lon]);

  const ok = lat != null && lon != null && name.trim().length > 1 && lat < -20.7 && lat > -21.5 && lon > 55.1 && lon < 55.9;
  const save = () => {
    if (!ok) return;
    const key = 'u-' + uid();
    addSpot({ key, name: name.trim(), town: 'Mon spot', lat: lat!, lon: lon!, sea, type, notes, shared: share, user: true });
    setSpotKey(key); router.dismissAll(); router.replace('/');
  };

  return (
    <Screen title="Nouveau spot" subtitle="Coin de pêche GPS" right={<Pressable onPress={() => router.back()} hitSlop={12}><Icon name="close" color={C.sub} /></Pressable>}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="pin" color={C.good} />
        <View style={{ flex: 1 }}>
          {lat != null && lon != null ? <><Txt style={{ fontFamily: F.semi }}>{lat.toFixed(5)}, {lon.toFixed(5)}</Txt><Txt style={{ color: C.sub, fontSize: 13 }}>{acc != null ? `Précision ± ${Math.round(acc)} m` : 'Point choisi sur la carte'}</Txt></> : <Txt style={{ color: C.sub }}>Localisation…</Txt>}
        </View>
        {busy ? <ActivityIndicator color={C.text} /> : <Pressable onPress={locate} hitSlop={10}><Icon name="locate" color={C.text} /></Pressable>}
      </Card>
      <Field label="Nom" value={name} onChangeText={setName} placeholder="Ex. Galets après la ravine" maxLength={60} />
      <Txt style={{ color: C.sub, fontSize: 13 }}>Type de poste</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(TYPE_LABEL) as SpotType[]).map(t => (
          <Pressable key={t} onPress={() => setType(t)} style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 12, backgroundColor: type === t ? C.good : 'rgba(255,255,255,0.07)' }}>
            <Txt style={{ color: type === t ? C.bg : C.text, fontFamily: F.semi }}>{TYPE_LABEL[t]}</Txt>
          </Pressable>
        ))}
      </View>
      <Txt style={{ color: C.sub, fontSize: 13 }}>Le large est vers… (sert à savoir si le vent vient de la mer ou de la terre)</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {DIRS.map(([l, d]) => (
          <Pressable key={l} onPress={() => setSea(d)} style={{ width: 58, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: sea === d ? C.sea : 'rgba(255,255,255,0.07)' }}>
            <Txt style={{ fontFamily: F.semi }}>{l}</Txt>
          </Pressable>
        ))}
      </View>
      <Field label="Notes (fond, accroches, accès)" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: 12 }} maxLength={800} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt>Partager avec les membres</Txt><Switch value={share} onValueChange={setShare} trackColor={{ true: C.good }} />
      </View>
      <Button label="Enregistrer le spot" icon="pin" onPress={save} disabled={!ok} />
      {lat != null && !ok && name.trim().length > 1 ? <Txt style={{ color: C.bad }}>Position hors de La Réunion.</Txt> : null}
    </Screen>
  );
}
