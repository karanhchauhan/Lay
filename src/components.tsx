import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Track } from './contracts';
import { shouldAnimate, theme } from './theme';
import { AVATARS, type AvatarKind } from './catalog';

const c = theme.colors;
export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, size = 20, color = c.muted }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} accessible={false} aria-hidden />;
}
export function Button({ label, onPress, icon, secondary = false, disabled = false }: { label: string; onPress: () => void; icon?: IconName; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [ui.button, secondary ? ui.secondary : ui.primary, (pressed || disabled) && { opacity: .65 }]}>
    {icon && <Icon name={icon} size={17} color={secondary ? c.plum : c.white} />}<Text style={[ui.buttonLabel, { color: secondary ? c.plum : c.white }]}>{label}</Text>
  </Pressable>;
}
export function IconButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [ui.iconButton, pressed && { backgroundColor: c.lilac }]}><Icon name={name} color={c.plum} /></Pressable>;
}
export function Pill({ children, green = false }: { children: string; green?: boolean }) {
  return <View style={[ui.pill, green && { backgroundColor: c.mint }]}><Text style={[ui.pillText, green && { color: c.green }]}>{children}</Text></View>;
}
export function Control({ label, detail, value, onChange }: { label: string; detail: string; value: boolean; onChange: (value: boolean) => void }) {
  return <View style={ui.control}><View style={{ flex: 1 }}><Text style={ui.h3}>{label}</Text><Text style={ui.small}>{detail}</Text></View><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: '#D7CEDF', true: '#8964B0' }} thumbColor={c.white} /></View>;
}
export function Avatar({ kind = 'moon', size = 46 }: { kind?: AvatarKind; size?: number }) {
  if (!['moon', 'leaf', 'star'].includes(kind)) {
    const palette: Partial<Record<AvatarKind, [string, string]>> = { cat: ['#E3D5F3', '#BCA0D6'], bunny: ['#F8DFE9', '#FFF6FA'], bear: ['#F4E2CE', '#C69F83'], frog: ['#DBE8D7', '#AAD09A'], ghost: ['#D9D7EF', '#FAF8FF'], cloud: ['#DCE8F0', '#FFFFFF'], fox: ['#FBE2D5', '#EFB18C'], panda: ['#E3E5F0', '#FAFAFF'], sun: ['#FBECCF', '#F6CD71'] };
    const [background, fill] = palette[kind] ?? ['#E3D5F3', '#BCA0D6'];
    return <View accessible={false} style={{ width: size, height: size, borderRadius: size * .36, backgroundColor: background, overflow: 'hidden' }}><Svg width={size} height={size} viewBox="0 0 80 80" preserveAspectRatio="xMidYMid meet">
      {kind === 'bunny' && <><Rect x="20" y="6" width="14" height="40" rx="7" fill={fill} /><Rect x="47" y="6" width="14" height="40" rx="7" fill={fill} /><Path d="M27 13V30 M54 13V30" stroke="#EBC3D5" strokeWidth="5" strokeLinecap="round" /></>}
      {(kind === 'cat' || kind === 'fox') && <Path d="M13 44 L13 14 L34 28 H48 L67 14 L67 47Z" fill={fill} />}
      {(kind === 'bear' || kind === 'panda') && <><Circle cx="20" cy="26" r="11" fill={kind === 'panda' ? c.plum : fill} /><Circle cx="60" cy="26" r="11" fill={kind === 'panda' ? c.plum : fill} /></>}
      {kind === 'sun' && <Path d="M40 6V15 M40 65V74 M6 40H15 M65 40H74 M16 16L23 23 M57 57L64 64 M16 64L23 57 M57 23L64 16" stroke={fill} strokeWidth="5" strokeLinecap="round" />}
      {kind === 'frog' && <><Circle cx="24" cy="28" r="13" fill={fill} /><Circle cx="56" cy="28" r="13" fill={fill} /></>}
      {kind === 'ghost' ? <Path d="M14 69V40Q14 14 40 14Q66 14 66 40V69L57 62L49 69L40 62L31 69L23 62Z" fill={fill} /> : kind === 'cloud' ? <Path d="M17 62C-2 52 7 33 22 35C21 12 54 10 59 35C78 32 83 60 65 63Z" fill={fill} /> : <Rect x="13" y={kind === 'sun' ? 17 : 29} width="54" height={kind === 'sun' ? 48 : 40} rx="24" fill={fill} />}
      {kind === 'panda' && <><Circle cx="29" cy="43" r="9" fill={c.plum} /><Circle cx="51" cy="43" r="9" fill={c.plum} /></>}
      <Circle cx="29" cy="44" r="2.6" fill={kind === 'panda' ? '#FFFFFF' : c.plum} /><Circle cx="51" cy="44" r="2.6" fill={kind === 'panda' ? '#FFFFFF' : c.plum} />
      <Path d="M34 55Q40 62 46 55" stroke={c.plum} strokeWidth="2.4" strokeLinecap="round" fill="none" /><Circle cx="21" cy="53" r="4" fill="#ECAABE" opacity=".65" /><Circle cx="59" cy="53" r="4" fill="#ECAABE" opacity=".65" />
    </Svg></View>;
  }
  const fill = kind === 'moon' ? '#CAB4EA' : kind === 'leaf' ? '#ADCDB7' : '#E5B7C8';
  return <View accessible={false} style={{ width: size, height: size, borderRadius: size * .36, backgroundColor: fill, overflow: 'hidden' }}>
    <Svg width={size} height={size} viewBox="0 0 80 80" preserveAspectRatio="xMidYMid meet">
      <Path d={kind === 'leaf' ? 'M10 80 Q4 25 39 14 Q77 9 74 80' : 'M9 80 Q3 37 23 22 Q41 9 60 27 Q79 38 72 80'} fill={kind === 'moon' ? '#F9DCB5' : kind === 'leaf' ? '#DDF0C3' : '#FFE9DC'} />
      <Path d="M20 37 Q24 23 35 24 Q42 42 64 29" stroke={c.plum} strokeWidth="8" strokeLinecap="round" fill="none" />
      <Circle cx="31" cy="47" r="2.3" fill={c.plum} /><Circle cx="51" cy="47" r="2.3" fill={c.plum} />
      <Path d="M34 58 Q41 64 48 58" stroke={c.plum} strokeWidth="2" fill="none" strokeLinecap="round" />
      <Circle cx="24" cy="55" r="4" fill="#EDB3A8" /><Circle cx="58" cy="55" r="4" fill="#EDB3A8" />
    </Svg>
  </View>;
}
export function AvatarPicker({ value, onChange, expanded = true }: { value: AvatarKind; onChange: (value: AvatarKind) => void; expanded?: boolean }) {
  return <View style={{ gap: 10 }}><Text style={ui.h3}>Pick your little alter ego</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{AVATARS.filter((_, index) => expanded || index < 3).map(kind => <Pressable key={kind} accessibilityRole="button" accessibilityLabel={'Choose ' + kind + ' avatar'} accessibilityState={{ selected: value === kind }} onPress={() => onChange(kind)} style={{ alignItems: 'center', gap: 5, padding: 6, borderRadius: 19, borderWidth: 2, borderColor: value === kind ? c.purple : 'transparent' }}><Avatar kind={kind} size={52} /><Text style={ui.caption}>{kind}</Text></Pressable>)}</View>{!expanded && <Text style={ui.small}>More avatars will unlock after the beta database update.</Text>}</View>;
}
export function Artwork({ track, size = 52 }: { track: Track; size?: number }) {
  const palette = track.art === 'garden' ? ['#D2E0BF', '#829A6D', '#FAEDD5'] : track.art === 'tide' ? ['#C0D4DF', '#7197AF', '#F1E1C9'] : ['#DAC5EC', '#9476B0', '#F4D1B8'];
  return <View accessible={false} style={{ width: size, height: size, borderRadius: 9, overflow: 'hidden' }}><Svg width="100%" height="100%" viewBox="0 0 100 100"><Rect width="100" height="100" fill={palette[0]} /><Circle cx="64" cy="34" r="21" fill={palette[2]} /><Path d="M-5 68 Q28 37 58 66 T110 55 V110 H-5Z" fill={palette[1]} /><Path d="M-5 92 Q35 63 75 91 T110 78" stroke={palette[2]} strokeWidth="9" fill="none" opacity=".55" /></Svg></View>;
}
export function TrackRow({ track, detail }: { track: Track; detail?: string }) {
  return <View style={ui.row}><Artwork track={track} /><View style={{ flex: 1 }}><Text style={ui.h3}>{track.title}</Text><Text style={ui.small}>{track.artist}</Text>{detail && <Text style={ui.caption}>{detail}</Text>}</View><Icon name="musical-notes-outline" color={c.purple} size={18} /></View>;
}
export function Pulse({ reduced }: { reduced: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    opacity.setValue(1);
    if (reduced) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: .4, duration: theme.motion.pulseMs, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: theme.motion.pulseMs, useNativeDriver: true }),
    ]));
    animation.start();
    return () => { animation.stop(); opacity.setValue(1); };
  }, [reduced, opacity]);
  return <Animated.View accessibilityElementsHidden style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.green, opacity }} />;
}
export function useReducedMotion(preference: boolean) {
  const [system, setSystem] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setSystem(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem);
    return () => { active = false; subscription.remove(); };
  }, []);
  return !shouldAnimate(system, preference);
}
export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  h3: { fontFamily: theme.fonts.bold, fontSize: 14, lineHeight: 22, color: c.plum },
  body: { fontFamily: theme.fonts.regular, fontSize: 14, lineHeight: 23, color: c.muted },
  small: { fontFamily: theme.fonts.medium, fontSize: 12, lineHeight: 19, color: c.muted },
  caption: { fontFamily: theme.fonts.medium, fontSize: 10, lineHeight: 17, color: c.muted },
  button: { minHeight: 46, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 17, alignItems: 'center', justifyContent: 'center', gap: 8, flexDirection: 'row' },
  primary: { backgroundColor: c.plum }, secondary: { backgroundColor: c.lavender, borderWidth: 1, borderColor: c.border },
  buttonLabel: { fontFamily: theme.fonts.bold, fontSize: 12, lineHeight: 19 },
  iconButton: { width: theme.touchTarget, height: theme.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  pill: { backgroundColor: c.lilac, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 5, alignSelf: 'flex-start' },
  pillText: { fontFamily: theme.fonts.bold, fontSize: 10, lineHeight: 16, color: c.purple },
  control: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 17, borderBottomWidth: 1, borderColor: c.border },
});
