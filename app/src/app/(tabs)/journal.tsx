import { confirmAction, notify } from '@/lib/dialog';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Icon from '@/components/Icon';
import { Button, Card, Empty, Pill, Screen, SectionTitle, Segmented, Txt } from '@/components/ui';
import { dayShort, duration, hm } from '@/lib/format';
import { byLight, byRelation, bySea, byWind, MIN_SESSIONS, summary, type Bin } from '@/lib/insights';
import { deleteMedia } from '@/lib/media';
import { useStore, type Session } from '@/lib/store';
import { syncSession } from '@/lib/sync';
import { C, F } from '@/lib/theme';

export default function Journal() {
  const { sessions, upsertSession, removeSession } = useStore();
  const [tab, setTab] = useState<'sorties' | 'bilan'>('sorties');
  const [, tick] = useState(0);
  const active = sessions.find(s => !s.end);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(i); }, []);
  const sum = summary(sessions);

  const finish = (s: Session) => {
    const done = { ...s, end: Date.now() };
    upsertSession(done);
    syncSession(done).then(ok => ok && upsertSession({ ...done, synced: true })).catch(() => {});
  };
  const remove = (s: Session) => confirmAction('Supprimer la sortie ?', `${s.spotName} · ${s.catches.length} prise(s)`, 'Supprimer', () => { s.catches.forEach(c => deleteMedia(c.mediaUri)); removeSession(s.id); });

  return (
    <Screen title="Sorties" subtitle="Journal & recensement">
      <Segmented value={tab} onChange={setTab} options={[{ value: 'sorties', label: 'Mes sorties' }, { value: 'bilan', label: 'Recensement' }]} />

      {tab === 'sorties' ? (
        <>
          {active ? (
            <Card style={{ borderColor: C.good, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.good }} />
                <Txt style={{ fontFamily: F.semi, flex: 1 }}>En pêche · {active.spotName}</Txt>
                <Txt style={{ color: C.sub }}>{duration(Date.now() - active.start)}</Txt>
              </View>
              <Txt style={{ color: C.sub }}>{active.catches.length} prise(s) · {active.technique === 'surf' ? 'Surfcasting' : 'Petite traîne'}{active.cond?.ws != null ? ` · vent ${active.cond.ws} km/h au départ` : ''}</Txt>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button label="Prise" icon="fish" onPress={() => router.push({ pathname: '/prise', params: { session: active.id } })} style={{ flex: 1 }} />
                <Button label="Terminer" kind="ghost" onPress={() => finish(active)} style={{ flex: 1 }} />
              </View>
            </Card>
          ) : (
            <Card style={{ gap: 10 }}>
              <Txt style={{ fontFamily: F.semi, fontSize: 18 }}>Partir pêcher</Txt>
              <Txt style={{ color: C.sub }}>Démarrez une sortie au bord de l'eau : le vent, la mer et la lumière sont enregistrés automatiquement. Les sorties sans prise comptent aussi : ce sont elles qui rendent le bilan fiable.</Txt>
              <Button label="Démarrer une sortie" icon="plus" onPress={() => router.push('/sortie')} />
            </Card>
          )}

          <SectionTitle>Historique</SectionTitle>
          {sessions.filter(s => s.end).length === 0 ? <Empty title="Aucune sortie terminée" text="Vos sorties, prises, photos et vidéos apparaîtront ici." /> : null}
          {sessions.filter(s => s.end).map(s => (
            <Card key={s.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: F.semi, fontSize: 16 }}>{s.spotName}</Txt>
                  <Txt style={{ color: C.sub, fontSize: 13 }}>{dayShort(s.start)} · {hm(s.start)}–{hm(s.end!)} · {s.technique === 'surf' ? 'Surfcasting' : 'Traîne'}{s.cond?.ws != null ? ` · ${s.cond.ws} km/h` : ''}</Txt>
                </View>
                {s.catches.length ? <Pill label={`${s.catches.length} prise${s.catches.length > 1 ? 's' : ''}`} color={C.good} /> : <Pill label="Bredouille" color={C.faint} />}
                <Pressable onPress={() => remove(s)} hitSlop={10} accessibilityLabel="Supprimer"><Icon name="trash" size={18} color={C.faint} /></Pressable>
              </View>
              {s.catches.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {s.catches.map(c => (
                    <View key={c.id} style={{ width: 98, gap: 4 }}>
                      {c.mediaUri && c.mediaType === 'image' ? <Image source={{ uri: c.mediaUri }} style={{ width: 98, height: 98, borderRadius: 14 }} contentFit="cover" /> : <View style={{ width: 98, height: 98, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' }}><Icon name={c.mediaType === 'video' ? 'camera' : 'fish'} color={C.sub} /></View>}
                      <Txt style={{ fontSize: 12, fontFamily: F.semi }} numberOfLines={1}>{c.species}</Txt>
                      <Txt style={{ fontSize: 12, color: C.sub }}>{c.weight ? `${c.weight} kg` : ''}{c.released ? ' · relâché' : ''}</Txt>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stat label="Sorties" value={String(sum.sessions)} />
            <Stat label="Prises" value={String(sum.catches)} />
            <Stat label="Prises / h" value={sum.cpue.toFixed(2).replace('.', ',')} />
          </View>
          <Txt style={{ color: C.sub }}>{sum.blank} sortie(s) bredouille · {sum.hours.toFixed(1).replace('.', ',')} h de pêche</Txt>

          <SectionTitle>Par espèce</SectionTitle>
          {sum.species.length ? sum.species.map(([k, o]) => (
            <Card key={k} style={{ paddingVertical: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt style={{ fontFamily: F.semi }}>{k}</Txt><Txt style={{ fontFamily: F.bold }}>{o.n}</Txt></View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.06)', marginVertical: 8 }}><View style={{ height: 6, borderRadius: 3, width: `${(o.n / sum.species[0][1].n) * 100}%`, backgroundColor: C.good }} /></View>
              <Txt style={{ color: C.sub, fontSize: 13 }}>{o.kg.toFixed(1).replace('.', ',')} kg au total · record {o.max ? o.max.toString().replace('.', ',') + ' kg' : '—'} · {o.rel} relâché(s)</Txt>
            </Card>
          )) : <Empty title="Pas encore de prise" text="Le recensement se construit avec vos sorties." />}

          <SectionTitle>Ce qui marche pour vous</SectionTitle>
          {sum.sessions < MIN_SESSIONS
            ? <Card><Txt style={{ color: C.sub }}>Encore {MIN_SESSIONS - sum.sessions} sortie(s) terminée(s) avant d'afficher vos tendances. En dessous, l'écart entre deux catégories relève du hasard.</Txt></Card>
            : <>{[['Vent', byWind(sessions)], ['Orientation du vent', byRelation(sessions)], ['Moment', byLight(sessions)], ['Mer', bySea(sessions)]].map(([t, b]) => <Bins key={t as string} title={t as string} bins={b as Bin[]} />)}</>}
        </>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <Card style={{ flex: 1, paddingVertical: 14 }}><Txt style={{ color: C.sub, fontSize: 12 }}>{label}</Txt><Txt style={{ fontFamily: F.bold, fontSize: 26 }}>{value}</Txt></Card>;
}

function Bins({ title, bins }: { title: string; bins: Bin[] }) {
  const max = Math.max(0.01, ...bins.map(b => b.cpue));
  return (
    <Card style={{ gap: 8 }}>
      <Txt style={{ fontFamily: F.semi }}>{title}</Txt>
      {bins.map(b => (
        <View key={b.label} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt style={{ fontSize: 14 }}>{b.label}</Txt><Txt style={{ fontSize: 13, color: C.sub }}>{b.cpue.toFixed(2).replace('.', ',')} /h · {b.sessions} sortie{b.sessions > 1 ? 's' : ''}</Txt></View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.06)' }}><View style={{ height: 6, borderRadius: 3, width: `${(b.cpue / max) * 100}%`, backgroundColor: b.sessions < 3 ? C.faint : C.good }} /></View>
        </View>
      ))}
      <Txt style={{ color: C.faint, fontSize: 12 }}>Barres grises : moins de 3 sorties, résultat non significatif.</Txt>
    </Card>
  );
}
