import React, { useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Pill, ui } from './components';
import { m } from './mobile';
import { RealMap } from './RealMap';
import { AREA_TTL, type CoarseArea } from './nearbyLocation';
import type { AvatarKind } from './catalog';

// Development-only manual fixture. No account, device-location API or real person.
export function SelfAreaPreview() {
  const neighbourhoodExample = Platform.OS === 'web' && new URLSearchParams(window.location.search).get('area-example') === 'anand-nagar';
  const cell = neighbourhoodExample ? 'area2:10925:23871' : 'area2:10907:23899';
  const fixture = () => { const now = Date.now(); return { cell, observedAt: now, expiresAt: now + AREA_TTL }; };
  const [area, setArea] = useState<CoarseArea | null>(() => neighbourhoodExample ? fixture() : null);
  const [avatar, setAvatar] = useState<AvatarKind>('cat');
  useEffect(() => {
    const clear = () => setArea(null), app = AppState.addEventListener('change', v => { if (v !== 'active') clear(); });
    const hide = () => { if (document.visibilityState !== 'visible') clear(); };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', hide);
    return () => { app.remove(); if (Platform.OS === 'web') document.removeEventListener('visibilitychange', hide); };
  }, []);
  return <SafeAreaView style={m.root}><ScrollView contentContainerStyle={[m.content, { maxWidth: 600, width: '100%', alignSelf: 'center' }]}>
    <Pill>{neighbourhoodExample ? 'AREA EXAMPLE · NOT YOUR GPS' : 'FICTIONAL AREA · DESIGN TEST'}</Pill><Text style={m.headline}>{neighbourhoodExample ? 'Anand Nagar, Dahisar East.' : 'A little corner of your world.'}</Text>
    <Text style={ui.body}>{neighbourhoodExample ? 'An illustrative neighbourhood near a public landmark, rounded to about 1 km. No building was looked up or pinned. This does not confirm your location; the sample avatar is not your account.' : 'This is a fixed fictional area on public geography—not your location. No permission or account is used. The avatar is a local, private design fixture.'}</Text>
    <RealMap area={area} avatar={avatar} />
    <Button label={neighbourhoodExample ? 'Refresh area example' : 'Show fictional area'} onPress={() => setArea(fixture())} />
    <Button label="Hide sample area" secondary onPress={() => setArea(null)} />
    <Button label="Change sample avatar" secondary onPress={() => setAvatar(v => v === 'cat' ? 'frog' : 'cat')} />
    <Button label="Expire sample area" secondary onPress={() => { const now = Date.now(); setArea({ cell, observedAt: now - AREA_TTL, expiresAt: now }); }} />
    <Text style={ui.caption}>The real signed-in map uses only your main avatar and a fresh coarse cell after explicit location consent. No nearby people or public sharing.</Text>
  </ScrollView></SafeAreaView>;
}
