import React from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { SvgUri } from 'react-native-svg';
import { Button, ui } from './components';
import { c, m } from './mobile';
export type MapStatus = 'loading' | 'ready' | 'error' | 'unconfigured';
export function MapFrame({ children, status, retry, expanded = false }: { children?: React.ReactNode; status: MapStatus; retry: () => void; expanded?: boolean }) {
  return <View style={[{ gap: 8 }, expanded && { flex: 1 }]}>
    <View accessibilityLabel="Flat lavender map of public geography. No other people's locations are displayed." style={[{ height: 390, borderRadius: 25, overflow: 'hidden', backgroundColor: c.lilac, borderWidth: 1, borderColor: c.border }, expanded && { flex: 1, height: undefined, borderRadius: 0 }]}>
      {children}
      {status !== 'ready' && <View style={{ position: 'absolute', inset: 0, padding: 26, gap: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lavender }}>
        {status === 'loading' && <ActivityIndicator color={c.purple} accessibilityLabel="Loading map" />}
        <Text style={m.sectionTitle}>{status === 'loading' ? 'A little world of possibility.' : status === 'unconfigured' ? 'Map setup needed' : 'The map needs a moment.'}</Text>
        <Text style={[ui.small, { textAlign: 'center' }]}>{status === 'loading' ? 'Loading Lay’s lavender map…' : status === 'unconfigured' ? 'Add the platform-specific MapTiler key and restart the app. Native maps require a development build, not Expo Go.' : 'Tiles are unavailable. Check your connection; the provider may also have reached its free quota. Other tabs still work.'}</Text>
        {status === 'error' && <Button label="Try map again" onPress={retry} secondary />}
      </View>}
    </View>
    <View style={[m.between, { paddingHorizontal: 3 }]}>
      <Pressable accessibilityRole="link" accessibilityLabel="MapTiler maps and attribution" onPress={() => { void Linking.openURL('https://www.maptiler.com/copyright/').catch(() => {}); }} style={{ minHeight: 44, justifyContent: 'center' }}>
        <SvgUri uri="https://api.maptiler.com/resources/logo.svg" width={88} height={24} onError={() => {}} />
      </Pressable>
      <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => {}); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={ui.caption}>© MapTiler · © OpenStreetMap contributors</Text></Pressable>
    </View>
  </View>;
}
