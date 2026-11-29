import { confirmAction, notify } from '@/lib/dialog';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import Icon from '@/components/Icon';
import { Button, Card, Empty, Field, Pill, Screen, Segmented, Txt } from '@/components/ui';
import { ago, dayShort } from '@/lib/format';
import { RELATION_LABEL, type WindRelation } from '@/lib/geo';
import { useStore, uid } from '@/lib/store';
import { getProfile, supabase, type Profile } from '@/lib/supabase';
import { C, F } from '@/lib/theme';
import { snapshotConditions } from '@/lib/useForecast';

type Tab = 'tchat' | 'avis' | 'prises' | 'tendances';

export default function Community() {
  const [tab, setTab] = useState<Tab>('avis');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);
  const refresh = useCallback(async () => { setChecking(true); setProfile(await getProfile().catch(() => null)); setChecking(false); }, []);
  useEffect(() => {
    refresh();
    const sub = supabase?.auth.onAuthStateChange(() => refresh());
    return () => sub?.data.subscription.unsubscribe();
  }, [refresh]);
  const member = !!profile?.approved;

  return (
    <Screen title="Membres" subtitle="Communauté pêche du bord 974">
      {!supabase ? (
        <Card><Txt style={{ fontFamily: F.semi }}>Communauté non activée</Txt><Txt style={{ color: C.sub }}>Les avis restent sur votre téléphone. Le tchat, le partage des prises et les tendances collectives s'activent une fois la base Supabase configurée (guide fourni).</Txt></Card>
      ) : checking ? <ActivityIndicator color={C.good} /> : !profile ? <Login /> : !member ? (
        <Card style={{ gap: 6 }}><Txt style={{ fontFamily: F.semi }}>Compte en attente de validation</Txt><Txt style={{ color: C.sub }}>Un administrateur doit valider votre adhésion pour ouvrir le tchat et le partage.</Txt><Button label="Vérifier à nouveau" kind="ghost" onPress={refresh} /></Card>
      ) : null}
      <Segmented<Tab> value={tab} onChange={setTab} options={[{ value: 'avis', label: 'Avis' }, { value: 'tchat', label: 'Tchat' }, { value: 'prises', label: 'Prises' }, { value: 'tendances', label: 'Tendances' }]} />
      {tab === 'avis' ? <Reviews member={member} /> : null}
      {tab === 'tchat' ? (member ? <Chat me={profile!.id} /> : <Locked />) : null}
      {tab === 'prises' ? (member ? <Feed /> : <Locked />) : null}
      {tab === 'tendances' ? (member ? <Trends /> : <Locked />) : null}
      {profile?.is_admin ? <Admin /> : null}
    </Screen>
  );
}

const Locked = () => <Empty title="Réservé aux membres" text="Connectez-vous et faites valider votre compte pour accéder à cette rubrique." />;

function Login() {
  const [email, setEmail] = useState(''); const [code, setCode] = useState(''); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  const send = async () => { setBusy(true); const { error } = await supabase!.auth.signInWithOtp({ email: email.trim() }); setBusy(false); if (error) notify('Connexion', error.message); else setSent(true); };
  const verify = async () => { setBusy(true); const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' }); setBusy(false); if (error) notify('Code', error.message); };
  return (
    <Card style={{ gap: 10 }}>
      <Txt style={{ fontFamily: F.semi, fontSize: 17 }}>Rejoindre la communauté</Txt>
      {!sent ? <>
        <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="vous@exemple.re" />
        <Button label="Recevoir un code" onPress={send} disabled={busy || !email.includes('@')} />
      </> : <>
        <Field label="Code reçu par e-mail" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={8} />
        <Button label="Valider" onPress={verify} disabled={busy || code.length < 6} />
      </>}
    </Card>
  );
}

interface Rev { id: string; rating: number; text: string; t: number; who: string; ws?: number | null; rel?: WindRelation | null }
function Reviews({ member }: { member: boolean }) {
  const { spot, technique, reports, addReport } = useStore();
  const [rating, setRating] = useState(0); const [text, setText] = useState(''); const [list, setList] = useState<Rev[]>([]);
  const load = useCallback(async () => {
    const local: Rev[] = reports.filter(r => r.spotKey === spot.key).map(r => ({ id: r.id, rating: r.rating, text: r.text, t: r.t, who: 'Moi', ws: r.cond?.ws, rel: r.cond?.relation }));
    if (member && supabase) {
      const { data } = await supabase.from('reports').select('id,rating,body,wind_kmh,wind_relation,created_at,profiles(pseudo)').eq('spot_key', spot.key).order('created_at', { ascending: false }).limit(40);
      if (data) return setList(data.map((r: any) => ({ id: r.id, rating: r.rating, text: r.body, t: Date.parse(r.created_at), who: r.profiles?.pseudo ?? 'Membre', ws: r.wind_kmh, rel: r.wind_relation })));
    }
    setList(local);
  }, [spot.key, member, reports]);
  useEffect(() => { load(); }, [load]);
  const post = async () => {
    const cond = await snapshotConditions(spot, technique).catch(() => undefined);
    if (member && supabase) {
      const { error } = await supabase.from('reports').insert({ spot_key: spot.key, spot_name: spot.name, rating, body: text.trim(), wind_kmh: cond?.ws ?? null, wind_relation: cond?.relation ?? null, wave_m: cond?.hs ?? null });
      if (error) return notify('Avis', error.message);
    } else addReport({ id: uid(), spotKey: spot.key, rating, text: text.trim(), t: Date.now(), cond });
    setRating(0); setText(''); load();
  };
  return (
    <>
      <Card style={{ gap: 10 }}>
        <Txt style={{ fontFamily: F.semi }}>Sur place à {spot.name} ?</Txt>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[1, 2, 3, 4, 5].map(i => <Pressable key={i} onPress={() => setRating(i)} hitSlop={6} accessibilityLabel={`${i} sur 5`}><Icon name="star" size={30} color={C.ok} fill={i <= rating ? C.ok : 'none'} /></Pressable>)}
        </View>
        <Field label="Ce que vous constatez" value={text} onChangeText={setText} multiline maxLength={600} placeholder="Eau, vent réel, touches, accès…" style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} />
        <Button label="Publier l'avis" onPress={post} disabled={!rating || text.trim().length < 3} />
        <Txt style={{ color: C.faint, fontSize: 12 }}>Le vent du moment est joint automatiquement à l'avis.</Txt>
      </Card>
      {list.length ? list.map(r => (
        <Card key={r.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Txt style={{ color: C.ok, letterSpacing: 2 }}>{'★'.repeat(r.rating)}<Txt style={{ color: C.faint }}>{'★'.repeat(5 - r.rating)}</Txt></Txt>
            <Txt style={{ color: C.sub, fontSize: 13, flex: 1 }}>{r.who} · {ago(r.t)}</Txt>
          </View>
          <Txt>{r.text}</Txt>
          {r.ws != null ? <Pill label={`${r.ws} km/h${r.rel ? ' · ' + RELATION_LABEL[r.rel] : ''}`} color={C.sea} /> : null}
        </Card>
      )) : <Empty title="Pas encore d'avis" text="Soyez le premier à décrire les conditions réelles sur ce spot." />}
    </>
  );
}

interface Msg { id: number; author: string; body: string; created_at: string; pseudo?: string }
function Chat({ me }: { me: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [text, setText] = useState('');
  const names = useRef(new Map<string, string>());
  useEffect(() => {
    let alive = true;
    supabase!.from('messages').select('id,author,body,created_at,profiles(pseudo)').order('created_at', { ascending: false }).limit(80)
      .then(({ data }) => { if (alive && data) setMsgs(data.map((m: any) => { names.current.set(m.author, m.profiles?.pseudo ?? 'Membre'); return { ...m, pseudo: m.profiles?.pseudo }; })); });
    const ch = supabase!.channel('chat').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async p => {
      const m = p.new as Msg;
      if (!names.current.has(m.author)) { const { data } = await supabase!.from('profiles').select('pseudo').eq('id', m.author).maybeSingle(); names.current.set(m.author, (data as any)?.pseudo ?? 'Membre'); }
      setMsgs(x => [{ ...m, pseudo: names.current.get(m.author) }, ...x]);
    }).subscribe();
    return () => { alive = false; supabase!.removeChannel(ch); };
  }, []);
  const send = async () => { const b = text.trim(); if (!b) return; setText(''); const { error } = await supabase!.from('messages').insert({ body: b }); if (error) notify('Tchat', error.message); };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Card style={{ height: 440, padding: 10 }}>
        <FlatList inverted data={msgs} keyExtractor={m => String(m.id)} renderItem={({ item: m }) => (
          <View style={{ alignSelf: m.author === me ? 'flex-end' : 'flex-start', maxWidth: '82%', backgroundColor: m.author === me ? C.good + '30' : 'rgba(255,255,255,0.07)', borderRadius: 16, padding: 10, marginVertical: 3 }}>
            <Txt style={{ color: C.sub, fontSize: 11 }}>{m.pseudo ?? 'Membre'} · {ago(Date.parse(m.created_at))}</Txt>
            <Txt>{m.body}</Txt>
          </View>
        )} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={C.faint} maxLength={1000} style={{ flex: 1, minHeight: 50, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', color: C.text, paddingHorizontal: 14, fontFamily: F.reg, fontSize: 16 }} />
        <Pressable onPress={send} accessibilityLabel="Envoyer" style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: C.good, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" color={C.bg} /></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Feed() {
  const [items, setItems] = useState<any[] | null>(null);
  useEffect(() => {
    (async () => {
      const { data } = await supabase!.from('catches').select('id,species,weight_kg,spot_name,caught_at,media_path,media_type,released,profiles(pseudo)').eq('shared', true).order('caught_at', { ascending: false }).limit(30);
      const out = await Promise.all((data ?? []).map(async (c: any) => {
        if (c.media_path && c.media_type !== 'video') { const { data: u } = await supabase!.storage.from('media').createSignedUrl(c.media_path, 3600); return { ...c, url: u?.signedUrl }; }
        return c;
      }));
      setItems(out);
    })();
  }, []);
  if (!items) return <ActivityIndicator color={C.good} />;
  if (!items.length) return <Empty title="Aucune prise partagée" text="Cochez « Partager » en déclarant une prise." />;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{items.map(c => (
    <Card key={c.id} style={{ width: '48%', padding: 0, overflow: 'hidden' }}>
      {c.url ? <Image source={{ uri: c.url }} style={{ width: '100%', aspectRatio: 1 }} contentFit="cover" /> : <View style={{ aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="fish" size={30} color={C.sub} /></View>}
      <View style={{ padding: 10 }}>
        <Txt style={{ fontFamily: F.semi }} numberOfLines={1}>{c.species}{c.weight_kg ? ` · ${c.weight_kg} kg` : ''}</Txt>
        <Txt style={{ color: C.sub, fontSize: 12 }} numberOfLines={1}>{c.profiles?.pseudo ?? 'Membre'} · {dayShort(Date.parse(c.caught_at))}</Txt>
      </View>
    </Card>))}</View>;
}

function Trends() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { supabase!.from('insights').select('*').then(({ data }) => setRows(data ?? [])); }, []);
  if (!rows) return <ActivityIndicator color={C.good} />;
  const groups = ['vent', 'orientation', 'moment', 'mer'];
  const total = rows.find(r => r.dim === 'total');
  return (
    <>
      <Card><Txt style={{ color: C.sub }}>Prises par heure de pêche, toutes sorties des membres confondues (bredouilles comprises). {total ? `${total.sessions} sorties, ${Number(total.hours).toFixed(0)} h.` : ''} Une catégorie n'apparaît qu'à partir de 10 sorties.</Txt></Card>
      {groups.map(g => {
        const b = rows.filter(r => r.dim === g && r.sessions >= 10);
        if (!b.length) return null;
        const max = Math.max(...b.map(r => Number(r.cpue)));
        return (
          <Card key={g} style={{ gap: 8 }}>
            <Txt style={{ fontFamily: F.semi, textTransform: 'capitalize' }}>{g}</Txt>
            {b.sort((x, y) => y.cpue - x.cpue).map(r => (
              <View key={r.label}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt>{r.label}</Txt><Txt style={{ color: C.sub, fontSize: 13 }}>{Number(r.cpue).toFixed(2)} /h · {r.sessions}</Txt></View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.06)', marginTop: 4 }}><View style={{ height: 6, borderRadius: 3, width: `${(Number(r.cpue) / max) * 100}%`, backgroundColor: C.good }} /></View></View>
            ))}
          </Card>
        );
      })}
      {!rows.some(r => r.dim !== 'total' && r.sessions >= 10) ? <Empty title="Pas encore assez de sorties" text="Les tendances collectives apparaissent quand les membres ont enregistré suffisamment de sorties." /> : null}
    </>
  );
}

function Admin() {
  const [pending, setPending] = useState<any[]>([]);
  const load = useCallback(() => { supabase!.from('profiles').select('id,pseudo,created_at').eq('approved', false).then(({ data }) => setPending(data ?? [])); }, []);
  useEffect(() => { load(); }, [load]);
  if (!pending.length) return null;
  return (
    <Card style={{ gap: 8 }}>
      <Txt style={{ fontFamily: F.semi }}>Demandes d'adhésion</Txt>
      {pending.map(p => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt style={{ flex: 1 }}>{p.pseudo ?? p.id.slice(0, 8)}</Txt>
          <Button label="Valider" onPress={async () => { await supabase!.from('profiles').update({ approved: true }).eq('id', p.id); load(); }} />
        </View>
      ))}
    </Card>
  );
}
