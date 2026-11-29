import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { assess, rain24At, type Technique } from '@/lib/conditions';
import type { Hour } from '@/lib/forecast';
import type { Spot } from '@/lib/spots';
import { C, F, verdictColor, windColor } from '@/lib/theme';
import { Txt } from './ui';

const hh = (t: number) => String(new Date(t + 4 * 3600000).getUTCHours()).padStart(2, '0') + 'h';

/* Bandeau horaire : barre de vent (hauteur + couleur), flèche de direction, rafale, verdict. */
export default function HourStrip({ hours, spot, tech, selected, onSelect }: { hours: Hour[]; spot: Spot; tech: Technique; selected: number; onSelect: (i: number) => void }) {
  const max = useMemo(() => Math.max(30, ...hours.map(h => h.wg ?? h.ws ?? 0)), [hours]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 18 }}>
      {hours.map((h, i) => {
        const a = assess(h, spot, tech, rain24At(hours, i));
        const on = i === selected;
        const H = 84, bh = h.ws == null ? 2 : Math.max(4, (h.ws / max) * H), gh = h.wg == null ? 0 : (h.wg / max) * H;
        const rot = h.wd == null ? 0 : (h.wd + 180) % 360;
        const dayStart = hh(h.t) === '00h';
        return (
          <View key={h.t} style={{ alignItems: 'center' }}>
            <Pressable onPress={() => onSelect(i)} accessibilityLabel={`${hh(h.t)}, vent ${h.ws ?? 'inconnu'} kilomètres heure`} style={[s.col, on && s.on, dayStart && { borderLeftWidth: 2, borderLeftColor: 'rgba(255,255,255,0.25)' }]}>
              <Txt style={[s.t, on && { color: C.text }]}>{hh(h.t)}</Txt>
              <Svg width={18} height={18} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${rot}deg` }] }}>
                <Path d="M12 3l6 10h-4v8h-4v-8H6z" fill={windColor(h.ws)} />
              </Svg>
              <Txt style={s.v}>{h.ws ?? '—'}</Txt>
              <View style={{ height: H, width: 16, justifyContent: 'flex-end' }}>
                <View style={{ position: 'absolute', bottom: 0, width: 16, height: gh, borderRadius: 6, backgroundColor: windColor(h.wg), opacity: 0.22 }} />
                <View style={{ width: 16, height: bh, borderRadius: 6, backgroundColor: windColor(h.ws) }} />
              </View>
              <Txt style={s.g}>{h.wg ?? ''}</Txt>
              <View style={[s.dot, { backgroundColor: verdictColor(a.verdict) }]} />
              {h.src === 'ECMWF' ? <Txt style={s.src}>EC</Txt> : <Txt style={[s.src, { color: 'transparent' }]}>.</Txt>}
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  col: { width: 46, alignItems: 'center', gap: 5, paddingVertical: 10, borderRadius: 16 },
  on: { backgroundColor: 'rgba(255,255,255,0.10)' },
  t: { color: C.sub, fontSize: 12, fontFamily: F.med },
  v: { fontFamily: F.semi, fontSize: 15 },
  g: { color: C.sub, fontSize: 11 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  src: { fontSize: 9, color: C.faint, fontFamily: F.semi },
});
