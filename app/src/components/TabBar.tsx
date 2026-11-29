import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, F } from '@/lib/theme';
import Icon, { type IconName } from './Icon';
import { Txt } from './ui';

const META: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Vent', icon: 'wind' },
  carte: { label: 'Carte', icon: 'map' },
  journal: { label: 'Sorties', icon: 'journal' },
  communaute: { label: 'Membres', icon: 'people' },
  plus: { label: 'Plus', icon: 'more' },
};

type Props = { state: { index: number; routes: { key: string; name: string }[] }; navigateToTab: (key: string) => void; insets: { bottom: number } };

export default function TabBar({ state, navigateToTab, insets }: Props) {
  return (
    <View style={[s.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <BlurView intensity={40} tint="dark" style={s.bar}>
        {state.routes.map((r, i) => {
          const m = META[r.name]; if (!m) return null;
          const on = i === state.index;
          return (
            <Pressable key={r.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={m.label}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); navigateToTab(r.key); }} style={s.item}>
              <View style={[s.iconWrap, on && { backgroundColor: C.good + '22' }]}><Icon name={m.icon} size={22} color={on ? C.good : C.sub} /></View>
              <Txt style={{ fontSize: 11, fontFamily: on ? F.semi : F.med, color: on ? C.text : C.sub }}>{m.label}</Txt>
            </Pressable>
          );
        })}
      </BlurView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 0 },
  bar: { flexDirection: 'row', borderRadius: 26, overflow: 'hidden', paddingVertical: 8, backgroundColor: 'rgba(10,30,46,0.75)', borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke },
  item: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52, justifyContent: 'center' },
  iconWrap: { width: 46, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
