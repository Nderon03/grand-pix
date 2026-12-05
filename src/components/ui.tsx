/**
 * GRAND PIX UI kit — a race-weekend broadcast, not a card game:
 *  - panels with hard corners and a coloured "sector" edge
 *  - skewed tags like on-screen graphics ("R02", "PARC FERMÉ", "PUSH LAP")
 *  - every number that's a time or a score in a monospace font, like the timing screen
 *  - purple / green / yellow carry their timing meanings: best, personal best, caution
 */
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { c, font, radius, space, themed } from '@/theme/tokens';
import { useKeepScroll } from '@/lib/keepScroll';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true, padded = true, refreshControl }: { children: React.ReactNode; scroll?: boolean; padded?: boolean; refreshControl?: React.ReactElement }) {
  const keep = useKeepScroll();
  const inner = <View style={[s.column, padded && { padding: space(4), gap: space(4) }]}>{children}</View>;
  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      {scroll ? (
        <ScrollView {...keep} contentContainerStyle={{ paddingBottom: space(12) }} keyboardShouldPersistTaps="handled" refreshControl={refreshControl as never}>
          {inner}
        </ScrollView>
      ) : inner}
    </SafeAreaView>
  );
}

// ── type ──────────────────────────────────────────────────────────────────────────────────
export function Display({ children, style, numberOfLines }: { children: React.ReactNode; style?: TextStyle; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[s.display, style]}>{children}</Text>;
}
export function H1({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[s.h1, style]}>{children}</Text>;
}
export function H2({ children, style, numberOfLines }: { children: React.ReactNode; style?: TextStyle; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[s.h2, style]}>{children}</Text>;
}
export function P({ children, muted, faint, style, numberOfLines }: { children: React.ReactNode; muted?: boolean; faint?: boolean; style?: TextStyle; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[s.p, muted && { color: c.muted }, faint && { color: c.faint }, style]}>{children}</Text>;
}
export function Strong({ children, style, numberOfLines }: { children: React.ReactNode; style?: TextStyle; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[s.p, { fontFamily: font.bodySemi }, style]}>{children}</Text>;
}
export function Label({ children, color = c.muted, style }: { children: React.ReactNode; color?: string; style?: TextStyle }) {
  return <Text style={[s.label, { color }, style]}>{children}</Text>;
}
/** A number set like a timing screen. */
export function Mono({ children, style, color = c.text, size = 15 }: { children: React.ReactNode; style?: TextStyle; color?: string; size?: number }) {
  return <Text style={[{ fontFamily: font.mono, fontSize: size, color, fontVariant: ['tabular-nums'] }, style]}>{children}</Text>;
}

/** A skewed broadcast tag: "R02", "PARC FERMÉ", "PUSH LAP". */
export function Tag({ label, color = c.primary, solid = true, icon, style }: { label: string; color?: string; solid?: boolean; icon?: IconName; style?: ViewStyle }) {
  const fg = solid ? (color === c.gold || color === c.good || color === c.caution ? c.onGold : '#fff') : color;
  return (
    <View style={[{ alignSelf: 'flex-start', transform: [{ skewX: '-12deg' }], backgroundColor: solid ? color : `${color}1F`, borderWidth: solid ? 0 : 1, borderColor: `${color}66`, paddingHorizontal: space(2.5), paddingVertical: 3 }, style]}>
      <View style={{ transform: [{ skewX: '12deg' }], flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
        <Text style={{ fontFamily: font.bodySemi, fontSize: 11.5, letterSpacing: 1, color: fg, textTransform: 'uppercase' }}>{label}</Text>
      </View>
    </View>
  );
}

/** Section title: italic caps with a slanted red speed bar. */
export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row gap={2.5}>
        <View style={{ width: 5, height: 20, backgroundColor: c.primary, transform: [{ skewX: '-14deg' }] }} />
        <H2>{title}</H2>
      </Row>
      {action}
    </Row>
  );
}

/** A thin chequered strip — used sparingly, at the top of big moments. */
export function Chequer({ rows = 2, cell = 6, width = 96, color = '#F0F1F5' }: { rows?: number; cell?: number; width?: number; color?: string }) {
  const cols = Math.ceil(width / cell);
  return (
    <View style={{ width, overflow: 'hidden' }}>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {Array.from({ length: cols }, (_, i) => <View key={i} style={{ width: cell, height: cell, backgroundColor: (i + r) % 2 ? 'transparent' : color }} />)}
        </View>
      ))}
    </View>
  );
}

// ── surfaces ──────────────────────────────────────────────────────────────────────────────
/** A timing-screen panel. `stripe` is its sector colour (left edge); `tone` outlines it. */
export function Card({ children, style, onPress, tone, stripe }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; tone?: 'primary' | 'gold' | 'good' | 'bad' | 'push'; stripe?: string }) {
  const toneStyle = tone ? { borderColor: { primary: c.primary, gold: c.gold, good: c.good, bad: c.bad, push: c.push }[tone] } : null;
  const body = (
    <View style={[s.card, toneStyle, stripe ? { paddingLeft: space(5) } : null, style]}>
      {stripe ? <View style={[s.stripe, { backgroundColor: stripe }]} /> : null}
      {children}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.88, transform: [{ scale: 0.995 }] }}>
      {body}
    </Pressable>
  ) : body;
}

/** Buttons are slanted pit boards. */
export function Button({ title, onPress, variant = 'primary', loading, disabled, small, icon }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'good'; loading?: boolean; disabled?: boolean; small?: boolean; icon?: IconName }) {
  const bg = { primary: c.primary, secondary: c.surfaceAlt, ghost: 'transparent', danger: c.badSoft, gold: c.gold, good: c.good }[variant];
  const fg = { primary: c.onPrimary, secondary: c.text, ghost: c.primary, danger: c.bad, gold: c.onGold, good: c.onGold }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: pressed && variant === 'primary' ? c.primaryPressed : bg, opacity: disabled ? 0.4 : pressed ? 0.9 : 1 }, variant === 'secondary' && { borderWidth: 1, borderColor: c.borderStrong }]}
    >
      <View style={{ transform: [{ skewX: '10deg' }] }}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <Row gap={2}>
            {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} /> : null}
            <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
          </Row>
        )}
      </View>
    </Pressable>
  );
}

export function Input(props: TextInputProps & { label?: string }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={{ gap: space(1.5) }}>
      {props.label ? <Label>{props.label}</Label> : null}
      <TextInput
        placeholderTextColor={c.faint}
        {...props}
        onFocus={(e) => { setFocus(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocus(false); props.onBlur?.(e); }}
        style={[s.input, focus && { borderColor: c.primary }, props.multiline && { minHeight: 96, textAlignVertical: 'top' }, props.style]}
      />
    </View>
  );
}

export function Chip({ label, active, onPress, color = c.primary, icon }: { label: string; active?: boolean; onPress?: () => void; color?: string; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress} style={[s.chip, active && { backgroundColor: color, borderColor: color }]}>
      <Row gap={1.5}>
        {icon ? <Ionicons name={icon} size={13} color={active ? (color === c.gold ? c.onGold : c.onPrimary) : c.muted} /> : null}
        <Text style={[s.chipText, active && { color: color === c.gold ? c.onGold : c.onPrimary }]}>{label}</Text>
      </Row>
    </Pressable>
  );
}

/** Segmented control with a red underline for the active item (like a broadcast menu). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[s.segmentItem, on && s.segmentOn]}>
            <Text numberOfLines={1} style={[s.segmentText, on && { color: c.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Small status pill. */
export function Pill({ label, color = c.muted, icon, solid }: { label: string; color?: string; icon?: IconName; solid?: boolean }) {
  return <Tag label={label} color={color} icon={icon} solid={!!solid} />;
}

export function ProgressBar({ value, color = c.primary }: { value: number; color?: string }) {
  return (
    <View style={s.track}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', backgroundColor: color }} />
    </View>
  );
}

/** A player's "helmet": initials on a hue picked from their name, with a visor stripe. */
export function Avatar({ name, size = 34, highlight }: { name: string; size?: number; highlight?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
  const hues = [c.primary, '#4DA3FF', c.gold, c.good, c.push, c.bronze];
  const tint = hues[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % hues.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: `${tint}26`, borderWidth: highlight ? 2 : 1, borderColor: highlight ? c.primary : `${tint}55`, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: size * 0.42, height: size * 0.16, backgroundColor: `${tint}55` }} />
      <Text style={{ fontFamily: font.bodySemi, fontSize: size * 0.38, color: tint }}>{initials}</Text>
    </View>
  );
}

export function Row({ children, style, gap = 2 }: { children: React.ReactNode; style?: ViewStyle; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space(gap) }, style]}>{children}</View>;
}

export function Loading() {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space(10), backgroundColor: c.bg }}><ActivityIndicator color={c.primary} /></View>;
}

export function Empty({ title, body, action, icon = 'flag-outline' }: { title: string; body?: string; action?: React.ReactNode; icon?: IconName }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space(9), gap: space(2.5) }}>
      <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] }}>
        <View style={{ transform: [{ rotate: '-45deg' }] }}><Ionicons name={icon} size={22} color={c.muted} /></View>
      </View>
      <H2 style={{ textAlign: 'center' }}>{title}</H2>
      {body ? <P muted style={{ textAlign: 'center', maxWidth: 320 }}>{body}</P> : null}
      {action}
    </Card>
  );
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Row style={{ backgroundColor: c.badSoft, padding: space(3), borderRadius: radius.md, borderLeftWidth: 3, borderLeftColor: c.bad }} gap={2}>
      <Ionicons name="alert-circle" size={18} color={c.bad} />
      <P style={{ color: c.bad, flex: 1 }}>{(error as Error).message ?? String(error)}</P>
    </Row>
  );
}

export function Disclaimer() {
  return <P faint style={{ fontSize: 12, lineHeight: 17, textAlign: 'center', paddingHorizontal: space(4) }}>GRAND PIX is an unofficial fan game, not affiliated with or endorsed by Formula 1, the FIA or any team. Free to play. No betting, no prizes.</P>;
}

const s = themed(() => StyleSheet.create({
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  display: { fontFamily: font.displayHeavy, fontSize: 38, lineHeight: 40, color: c.text, textTransform: 'uppercase', letterSpacing: -0.3 },
  h1: { fontFamily: font.displayHeavy, fontSize: 28, lineHeight: 31, color: c.text, textTransform: 'uppercase' },
  h2: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: c.text, textTransform: 'uppercase', letterSpacing: 0.3 },
  p: { fontFamily: font.body, fontSize: 15, lineHeight: 21, color: c.text },
  label: { fontFamily: font.bodySemi, fontSize: 11.5, letterSpacing: 1.4, textTransform: 'uppercase' },
  card: { backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: space(4), gap: space(3), overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  btn: { minHeight: 50, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(5), transform: [{ skewX: '-10deg' }], marginHorizontal: 5 },
  btnSmall: { minHeight: 36, paddingHorizontal: space(3.5) },
  btnText: { fontFamily: font.display, fontSize: 17, letterSpacing: 0.8, textTransform: 'uppercase' },
  input: { backgroundColor: c.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, color: c.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: space(3.5), paddingVertical: space(3) },
  chip: { paddingHorizontal: space(3), paddingVertical: space(1.5), borderRadius: radius.sm, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surface },
  chipText: { fontFamily: font.bodySemi, fontSize: 13, color: c.text },
  segment: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.border },
  segmentItem: { flex: 1, paddingVertical: space(2.5), alignItems: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -1 },
  segmentOn: { borderBottomColor: c.primary },
  segmentText: { fontFamily: font.bodySemi, fontSize: 13.5, color: c.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  track: { height: 4, backgroundColor: c.surfaceAlt, overflow: 'hidden' },
}));

/** A screen's data didn't load: say why, offer a retry (never an endless spinner). */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const msg = (error as Error)?.name === 'AbortError' ? 'The server took too long to answer.' : (error as Error)?.message ?? String(error);
  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: space(3), paddingVertical: space(8) }}>
        <Ionicons name="radio-outline" size={30} color={c.caution} />
        <H2 style={{ textAlign: 'center' }}>No signal from the pit wall</H2>
        <P muted style={{ textAlign: 'center', fontSize: 14 }}>{msg}</P>
        <Button title="Try again" icon="refresh" onPress={onRetry} />
      </Card>
    </Screen>
  );
}
