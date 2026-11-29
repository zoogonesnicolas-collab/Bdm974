import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R } from '@/lib/theme';
import Icon, { type IconName } from './Icon';

export function Screen({ children, scroll = true, title, subtitle, right, onRefresh, refreshing = false }: { children: ReactNode; scroll?: boolean; title?: string; subtitle?: string; right?: ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  const ins = useSafeAreaInsets();
  const head = title ? (
    <View style={s.head}>
      <View style={{ flex: 1 }}>
        {subtitle ? <Txt style={s.kicker}>{subtitle}</Txt> : null}
        <Txt style={s.title}>{title}</Txt>
      </View>
      {right}
    </View>
  ) : null;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <LinearGradient colors={['#0B2A40', '#06131F', '#06131F']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingTop: ins.top + 8, paddingBottom: ins.bottom + 110, paddingHorizontal: 18, gap: 14 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.text} /> : undefined}>
          {head}{children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: ins.top + 8 }}>{head ? <View style={{ paddingHorizontal: 18 }}>{head}</View> : null}{children}</View>
      )}
    </View>
  );
}

export function Txt({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return <Text style={[{ color: C.text, fontFamily: F.reg, fontSize: 15 }, style]} numberOfLines={numberOfLines}>{children}</Text>;
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const body = <View style={[s.card, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>{body}</Pressable> : body;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}><Txt style={s.section}>{children}</Txt><View style={{ flex: 1 }} />{right}</View>;
}

export function Pill({ label, color = C.good, solid }: { label: string; color?: string; solid?: boolean }) {
  return (
    <View style={[s.pill, { backgroundColor: solid ? color : color + '22', borderColor: color + '55' }]}>
      <Txt style={{ color: solid ? C.bg : color, fontFamily: F.semi, fontSize: 12 }}>{label}</Txt>
    </View>
  );
}

export function Button({ label, onPress, icon, kind = 'primary', disabled, style }: { label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = kind === 'primary' ? C.good : kind === 'danger' ? C.bad + '22' : 'rgba(255,255,255,0.08)';
  const fg = kind === 'primary' ? C.bg : kind === 'danger' ? C.bad : C.text;
  return (
    <Pressable disabled={disabled} accessibilityRole="button" onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }, style]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Txt style={{ color: fg, fontFamily: F.semi, fontSize: 15 }}>{label}</Txt>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { Haptics.selectionAsync().catch(() => {}); onChange(o.value); }} style={[s.segItem, on && { backgroundColor: 'rgba(255,255,255,0.14)' }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Txt style={{ fontFamily: on ? F.semi : F.med, color: on ? C.text : C.sub, fontSize: 14 }}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      <Txt style={{ color: C.sub, fontSize: 13 }}>{label}</Txt>
      <TextInput placeholderTextColor={C.faint} {...rest} style={[s.input, style]} />
    </View>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
      <Txt style={{ fontFamily: F.semi, fontSize: 17 }}>{title}</Txt>
      <Txt style={{ color: C.sub, textAlign: 'center', maxWidth: 300 }}>{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 2 },
  kicker: { color: C.sub, fontFamily: F.med, fontSize: 14 },
  title: { fontFamily: F.bold, fontSize: 32, letterSpacing: -0.5 },
  section: { fontFamily: F.semi, fontSize: 18 },
  card: { backgroundColor: C.card, borderColor: C.stroke, borderWidth: StyleSheet.hairlineWidth, borderRadius: R.l, padding: 16 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: StyleSheet.hairlineWidth, alignSelf: 'flex-start' },
  btn: { minHeight: 50, borderRadius: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 4 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 50, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', color: C.text, fontFamily: F.reg, fontSize: 16, paddingHorizontal: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.stroke },
});
