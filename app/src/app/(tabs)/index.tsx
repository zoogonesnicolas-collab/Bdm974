import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import HourStrip from '@/components/HourStrip';
import Icon from '@/components/Icon';
import { Card, Pill, Screen, SectionTitle, Segmented, Txt } from '@/components/ui';
import WindDial from '@/components/WindDial';
import { assess, favorableWindows, rain24At, type Technique } from '@/lib/conditions';
import { ago, dayShort, hm, km, relDay } from '@/lib/format';
import { compass, RELATION_LABEL } from '@/lib/geo';
import { useStore } from '@/lib/store';
import { moon, sunTimes } from '@/lib/sun';
import { C, F, verdictColor, verdictLabel, windColor } from '@/lib/theme';
import { nowIndex, useForecast } from '@/lib/useForecast';
import { TYPE_LABEL } from '@/lib/spots';
import Svg, { Path } from 'react-native-svg';
import { angleDiff } from '@/lib/geo';

const currentRelation = (toward: number, sea: number) => { const d = angleDiff(toward, sea); return d <= 45 ? 'porte au large' : d >= 135 ? 'porte vers le bord' : 'longe la côte'; };

export default function WindScreen() {
  const { spot, technique, setTechnique } = useStore();
  const { fc, loading, reload } = useForecast(spot);
  const [sel, setSel] = useState(0);
  useEffect(() => { setSel(nowIndex(fc)); }, [fc?.fetchedAt, spot.key]);

  const hours = fc?.hours ?? [];
  const strip = useMemo(() => hours.slice(nowIndex(fc), nowIndex(fc) + 72), [hours]);
  const selIdx = Math.max(0, sel - nowIndex(fc));
  const h = strip[selIdx];
  const a = h ? assess(h, spot, technique, rain24At(hours, hours.indexOf(h))) : null;
  const windows = useMemo(() => (fc ? favorableWindows(hours.filter(x => x.t > Date.now() - 3600000), spot, technique).slice(0, 6) : []), [fc, technique, spot]);
  const st = fc?.station;
  const sun = sunTimes(new Date(Date.now() + 4 * 3600000), spot.lat, spot.lon);
  const m = moon(Date.now());

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <View style={s.spotHead}>
      <Pressable onPress={() => router.push('/spots')} accessibilityRole="button" accessibilityLabel="Changer de spot" style={{ flex: 1 }}>
        <View>
          <Txt style={s.kicker}>{spot.town} · {TYPE_LABEL[spot.type]}{spot.user ? ' · mon spot' : ''}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt style={s.spotName} numberOfLines={1}>{spot.name}</Txt>
            <View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={20} color={C.sub} /></View>
          </View>
        </View>
      </Pressable>
        <Pressable onPress={reload} hitSlop={12} accessibilityLabel="Actualiser" style={s.round}>
          {loading ? <ActivityIndicator color={C.text} /> : <Icon name="refresh" size={20} color={C.text} />}
        </Pressable>
      </View>

      <Segmented<Technique> value={technique} onChange={setTechnique} options={[{ value: 'surf', label: 'Surfcasting' }, { value: 'traine', label: 'Petite traîne du bord' }]} />

      {spot.forbidden ? <Card style={{ borderColor: C.bad }}><Txt style={{ color: C.bad, fontFamily: F.semi }}>Pêche interdite sur ce secteur</Txt><Txt style={{ color: C.sub }}>Prévisions affichées pour information uniquement.</Txt></Card> : null}
      {spot.rnmr ? <Card><Txt style={{ fontFamily: F.semi }}>Réserve naturelle marine</Txt><Txt style={{ color: C.sub }}>Pêche de nuit interdite. Vérifiez le zonage avant de vous installer.</Txt></Card> : null}

      <Card style={{ padding: 18 }}>
        {!h ? (
          <View style={{ height: 200, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.good} /><Txt style={{ color: C.sub, marginTop: 10 }}>Chargement du vent…</Txt></View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt style={{ color: C.sub, fontFamily: F.med }}>{selIdx === 0 ? 'Maintenant' : `${relDay(h.t)} · ${hm(h.t)}`}</Txt>
              {a ? <Pill label={verdictLabel[a.verdict]} color={verdictColor(a.verdict)} solid /> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 }}>
              <WindDial size={176} ws={h.ws} wd={h.wd} sea={spot.sea} />
              <View style={{ flex: 1, gap: 10 }}>
                <View>
                  <Txt style={s.big}>{a?.relation ? RELATION_LABEL[a.relation] : '—'}</Txt>
                  <Txt style={{ color: C.sub }}>du {compass(h.wd)} · {h.wd != null ? Math.round(h.wd) + '°' : ''}</Txt>
                </View>
                <View>
                  <Txt style={s.label}>Rafales</Txt>
                  <Txt style={[s.val, { color: windColor(h.wg) }]}>{h.wg ?? '—'} <Txt style={s.unit}>km/h</Txt></Txt>
                </View>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Pill label={h.src === 'AROME' ? 'AROME 2,5 km' : 'ECMWF 9 km'} color={C.sea} />
                  {h.corrected ? <Pill label="Recalé station" color={C.good} /> : null}
                </View>
              </View>
            </View>
            {a ? (
              <View style={{ marginTop: 14, gap: 6 }}>
                {a.plus.map(x => <Reason key={x} ok text={x} />)}
                {a.minus.map(x => <Reason key={x} text={x} />)}
              </View>
            ) : null}
          </>
        )}
      </Card>

      {st && st.last ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[s.live, { backgroundColor: windColor(st.last.ff) + '26' }]}><Txt style={{ fontFamily: F.bold, fontSize: 20, color: windColor(st.last.ff) }}>{st.last.ff ?? '—'}</Txt></View>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: F.semi }}>Mesuré · {st.name}</Txt>
              <Txt style={{ color: C.sub, fontSize: 13 }}>Station Météo-France à {km(st.dist)} · {ago(st.last.t * 1000)} · rafale {st.last.fx ?? '—'} km/h · {compass(st.last.dd)}</Txt>
            </View>
          </View>
          {fc?.correction != null && Math.abs(fc.correction - 1) > 0.05 ? (
            <Txt style={{ color: C.sub, fontSize: 13, marginTop: 10 }}>À la station, le modèle annonçait environ {st.ratio && st.last.ff != null ? Math.round(st.last.ff / st.ratio) : '—'} km/h pour {st.last.ff} mesurés : il {fc.correction > 1 ? 'sous-estime' : 'surestime'} en ce moment. La prévision de {spot.name} est donc corrigée de {fc.correction > 1 ? '+' : ''}{Math.round((fc.correction - 1) * 100)} % (correction qui s'estompe sur 6 h). La mesure vaut pour la station, pas pour le spot.</Txt>
          ) : null}
        </Card>
      ) : null}

      <SectionTitle right={<Txt style={{ color: C.sub, fontSize: 13 }}>km/h · rafales</Txt>}>Heure par heure</SectionTitle>
      <View style={{ marginHorizontal: -18, paddingLeft: 18 }}>
        {strip.length ? <HourStrip hours={strip} spot={spot} tech={technique} selected={selIdx} onSelect={i => setSel(i + nowIndex(fc))} /> : null}
      </View>
      <Txt style={{ color: C.faint, fontSize: 12 }}>Pastille = verdict · EC = au-delà de l'horizon AROME (48 h), modèle ECMWF</Txt>

      <SectionTitle>Prochaines fenêtres favorables</SectionTitle>
      {windows.length ? windows.map(w => (
        <Card key={w.start} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
          <View style={s.winDay}><Txt style={{ fontFamily: F.bold, fontSize: 13, color: C.bg }}>{dayShort(w.start)}</Txt></View>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontFamily: F.semi, fontSize: 17 }}>{hm(w.start)} – {hm(w.end + 3600000)}</Txt>
            <Txt style={{ color: C.sub, fontSize: 13 }} numberOfLines={2}>{w.reasons.join(' · ')}</Txt>
          </View>
        </Card>
      )) : <Card><Txt style={{ color: C.sub }}>{fc ? 'Aucune fenêtre réunissant vent faible et bon moment sur 7 jours. Regardez les heures « correctes » ou un autre spot.' : '…'}</Txt></Card>}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Card style={s.mini}><Txt style={s.label}>Soleil</Txt><Txt style={s.small}>↑ {hm(sun.rise)}  ↓ {hm(sun.set)}</Txt></Card>
        <Card style={s.mini}><Txt style={s.label}>Lune</Txt><Txt style={s.small} numberOfLines={2}>{m.name.replace('Gibbeuse croissante', 'Croissante').replace('Gibbeuse décroissante', 'Décroissante')} · {Math.round(m.illum * 100)} %</Txt></Card>
        <Card style={s.mini}><Txt style={s.label}>Mer au large</Txt><Txt style={s.small}>{h?.hs != null ? `${h.hs.toFixed(1)} m · ${h.tp != null ? Math.round(h.tp) + ' s' : ''}` : '—'}</Txt></Card>
        <Card style={s.mini}><Txt style={s.label}>Courant au large</Txt>
          {h?.cv != null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Svg width={16} height={16} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${h.cd ?? 0}deg` }] }}><Path d="M12 3l6 10h-4v8h-4v-8H6z" fill={C.sea} /></Svg>
              <Txt style={s.small}>{(h.cv / 1.852).toFixed(1).replace('.', ',')} nd · vers {compass(h.cd)}{h.cd != null ? ` · ${currentRelation(h.cd, spot.sea)}` : ''}</Txt>
            </View>
          ) : <Txt style={s.small}>—</Txt>}
        </Card>
      </View>

      {fc ? (
        <Txt style={{ color: C.sub, fontSize: 12 }}>
          Actualisé à {hm(fc.fetchedAt)}{fc.generated ? ` · service vent ${ago(Date.parse(fc.generated))}` : ''}{fc.aromeRun ? ` · prévision AROME calculée le ${dayShort(Date.parse(fc.aromeRun + ':00:00Z'))} à ${hm(Date.parse(fc.aromeRun + ':00:00Z'))}` : ''}
        </Txt>
      ) : null}
      {fc?.warnings.map(w => <Txt key={w} style={{ color: C.ok, fontSize: 13 }}>⚠ {w}</Txt>)}
      <Pressable onPress={() => router.push('/methode')}><Txt style={{ color: C.faint, fontSize: 12, lineHeight: 18 }}>
        Vent : Météo-France AROME Outre-mer 2,5 km{fc?.aromeRun ? ` (run ${fc.aromeRun})` : ''}, recalé sur les stations côtières Météo-France ; au-delà de 48 h ECMWF IFS 9 km. Mer : Météo-France MFWAM. Courant : Météo-France SMOC (~8 km, indicatif, ne reproduit pas les courants de baïne au bord). Méthode et limites ›
      </Txt></Pressable>
    </Screen>
  );
}

function Reason({ ok, text }: { ok?: boolean; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: ok ? C.good : C.bad }} />
      <Txt style={{ flex: 1, color: ok ? C.text : C.sub }}>{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  spotHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kicker: { color: C.sub, fontFamily: F.med, fontSize: 14 },
  spotName: { fontFamily: F.bold, fontSize: 30, letterSpacing: -0.5, flexShrink: 1 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  big: { fontFamily: F.bold, fontSize: 22 },
  label: { color: C.sub, fontSize: 12, fontFamily: F.med },
  val: { fontFamily: F.bold, fontSize: 24 },
  unit: { fontSize: 13, color: C.sub, fontFamily: F.med },
  small: { fontFamily: F.semi, fontSize: 14, marginTop: 2, flexShrink: 1 },
  mini: { flexBasis: '47%', flexGrow: 1 },
  live: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  winDay: { backgroundColor: C.good, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, minWidth: 64, alignItems: 'center' },
});
