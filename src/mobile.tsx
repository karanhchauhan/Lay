import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, IconButton, type IconName, ui } from './components';
import { theme } from './theme';
export const c = theme.colors;
const f = theme.fonts;
export type ViewState = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

export function Sheet({ title, children, onClose, reduced = true }: { title: string; children: React.ReactNode; onClose: () => void; reduced?: boolean }) {
  const insets = useSafeAreaInsets();
  const [foreground, setForeground] = useState(true);
  useEffect(() => { const sub = AppState.addEventListener('change', value => setForeground(value === 'active')); return () => sub.remove(); }, []);
  return <Modal visible={foreground} transparent animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent={false}>
    <KeyboardAvoidingView style={m.scrim} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close sheet backdrop" onPress={onClose} accessible={false} />
      <View accessibilityViewIsModal role="dialog" aria-label={title} aria-modal style={[m.sheet, { paddingBottom: insets.bottom }]}>
        <View style={m.grabber} /><View style={m.sheetHeader}><Text accessibilityRole="header" style={m.sectionTitle}>{title}</Text><IconButton name="close" label="Close dialog" onPress={onClose} /></View>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={m.sheetBody}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={({ pressed }) => [m.chip, selected && m.chipSelected, pressed && { opacity: .7 }]}><Text style={[m.chipText, selected && { color: c.plum }]}>{label}</Text></Pressable>;
}
export function Field({ label, value, onChange, placeholder, maxLength = 1000, multiline = false, autoFocus = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number; multiline?: boolean; autoFocus?: boolean }) {
  return <View style={{ gap: 7 }}><Text style={ui.h3}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} maxLength={maxLength} multiline={multiline} autoFocus={autoFocus} autoCorrect={label !== 'Spotify track link'} autoCapitalize={label === 'Alias' || label === 'Spotify track link' ? 'none' : 'sentences'} style={[m.input, multiline && { minHeight: 105, textAlignVertical: 'top' }]} /><Text style={[ui.caption, { textAlign: 'right' }]}>{value.length}/{maxLength}</Text></View>;
}
export function Empty({ icon = 'sparkles-outline', title, detail, action, onPress }: { icon?: IconName; title: string; detail: string; action?: string; onPress?: () => void }) {
  return <View style={m.empty}><View style={m.emptyIcon}><Icon name={icon} size={29} color={c.purple} /></View><Text style={[m.sectionTitle, { textAlign: 'center' }]}>{title}</Text><Text style={[ui.body, { textAlign: 'center' }]}>{detail}</Text>{action && onPress && <Button label={action} onPress={onPress} secondary />}</View>;
}
export function ContentState({ state, onRestore, children }: { state: ViewState; onRestore: () => void; children: React.ReactNode }) {
  if (state === 'ready' || state === 'offline') return <>{state === 'offline' && <View style={m.softNotice}><Icon name="cloud-offline-outline" /><Text style={[ui.small, { flex: 1 }]}>Offline preview. Sample browsing works; chat sends will fail safely.</Text></View>}{children}</>;
  if (state === 'loading') return <View style={m.empty}><ActivityIndicator accessibilityLabel="Loading preview" color={c.purple} /><Text style={ui.body}>Finding a little connection…</Text><Button label="Finish loading preview" secondary onPress={onRestore} /></View>;
  return <Empty icon={state === 'error' ? 'cloud-offline-outline' : 'leaf-outline'} title={state === 'error' ? 'A little pause in the connection.' : 'A quiet corner, for now.'} detail={state === 'error' ? 'This is a simulated error. Your privacy choices are unchanged.' : 'This is the empty-state preview. There’s space for the next conversation.'} action="Restore sample content" onPress={onRestore} />;
}
export function Age({ timestamp, now }: { timestamp: number; now: number }) {
  const minutes = Math.max(0, Math.floor((now - timestamp) / 60_000));
  return <Text style={ui.caption}>{minutes < 1 ? 'just now' : minutes < 60 ? minutes + 'm' : Math.floor(minutes / 60) + 'h'}</Text>;
}
export const m = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.canvas }, frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 600, backgroundColor: c.canvas, borderColor: c.border, borderLeftWidth: 1, borderRightWidth: 1 },
  header: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 9, minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.canvas },
  logo: { fontFamily: f.extra, fontSize: 36, letterSpacing: -2, color: c.plum, lineHeight: 43 }, eyebrow: { fontFamily: f.bold, fontSize: 10, letterSpacing: 1.4, color: c.muted },
  headline: { fontFamily: f.extra, fontSize: 29, lineHeight: 38, letterSpacing: -1, color: c.plum }, sectionTitle: { fontFamily: f.bold, color: c.plum, fontSize: 18, lineHeight: 26, flexShrink: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 24, gap: 20 }, row: { flexDirection: 'row', gap: 10, alignItems: 'center' }, between: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  card: { backgroundColor: c.white, borderWidth: 1, borderColor: c.border, borderRadius: 23, padding: 18, gap: 14 }, purpleCard: { backgroundColor: c.lilac, borderColor: '#DED0ED' },
  nav: { flexDirection: 'row', padding: 7, gap: 4, backgroundColor: c.white, borderTopWidth: 1, borderColor: c.border }, tab: { flex: 1, minHeight: 57, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 4 }, tabText: { fontFamily: f.bold, fontSize: 10, color: c.muted },
  chip: { minHeight: 44, paddingHorizontal: 15, paddingVertical: 11, justifyContent: 'center', alignItems: 'center', borderRadius: 24, borderWidth: 1, borderColor: c.border, backgroundColor: c.white }, chipSelected: { backgroundColor: c.lilac, borderColor: '#CFBBE1' }, chipText: { fontFamily: f.bold, fontSize: 12, color: c.muted }, chips: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  input: { fontFamily: f.regular, fontSize: 14, lineHeight: 22, color: c.plum, borderWidth: 1, borderColor: c.border, borderRadius: 15, padding: 14, backgroundColor: c.white, minHeight: 48 },
  search: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, backgroundColor: c.white, borderWidth: 1, borderColor: c.border, borderRadius: 18, gap: 9 }, searchInput: { flex: 1, minWidth: 0, minHeight: 49, color: c.plum, fontFamily: f.regular, fontSize: 13 },
  scrim: { flex: 1, backgroundColor: '#25133277', justifyContent: 'flex-end', alignItems: 'center' }, sheet: { width: '100%', maxWidth: 600, maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: c.canvas, overflow: 'hidden' }, grabber: { width: 34, height: 4, borderRadius: 2, backgroundColor: '#CFC1DA', alignSelf: 'center', marginTop: 10 },
  sheetHeader: { paddingLeft: 20, paddingRight: 10, paddingVertical: 4, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'space-between' }, sheetBody: { padding: 20, paddingTop: 10, gap: 17, paddingBottom: 30 },
  empty: { padding: 28, gap: 15, alignItems: 'center', justifyContent: 'center', minHeight: 220 }, emptyIcon: { padding: 18, backgroundColor: c.lilac, borderRadius: 26 },
  softNotice: { backgroundColor: c.lavender, padding: 12, borderRadius: 15, flexDirection: 'row', gap: 10, alignItems: 'center' }, errorText: { color: '#8C374D', fontFamily: f.medium, fontSize: 13, lineHeight: 21 },
  postTitle: { fontFamily: f.bold, fontSize: 19, lineHeight: 28, color: c.plum, letterSpacing: -.4 }, postActions: { borderTopWidth: 1, borderColor: c.border, paddingTop: 5, flexDirection: 'row', gap: 16, alignItems: 'center' }, textAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  reply: { paddingLeft: 13, borderLeftWidth: 2, borderColor: '#DED0EC', gap: 7, paddingVertical: 8 },
  personaBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, minHeight: 44, backgroundColor: c.lilac, borderRadius: 22, gap: 6 },
  conversation: { gap: 12, borderBottomWidth: 1, borderColor: c.border, paddingVertical: 16, flexDirection: 'row', alignItems: 'center' }, bubble: { padding: 14, borderRadius: 18, backgroundColor: c.white, borderWidth: 1, borderColor: c.border, maxWidth: '88%', gap: 6, alignSelf: 'flex-start' }, mine: { backgroundColor: c.lilac, borderColor: '#DFD1EB', alignSelf: 'flex-end' },
  composer: { padding: 12, borderTopWidth: 1, borderColor: c.border, backgroundColor: c.canvas, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }, messageInput: { flex: 1, minHeight: 46, maxHeight: 112, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: c.white, borderWidth: 1, borderColor: c.border, fontFamily: f.regular, fontSize: 14, color: c.plum },
  unread: { backgroundColor: c.purple, height: 7, width: 7, borderRadius: 4 }, info: { fontFamily: f.medium, fontSize: 11, lineHeight: 18, color: c.muted },
});
