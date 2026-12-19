import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, ui } from './components';
import { c } from './mobile';
import type { NearbyPerson } from './nearbyDiscovery';

export function NearbyAvatarBadge({ person, onPress }: { person: NearbyPerson; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open nearby profile ${person.alias}. Position is illustrative, not their location.`} onPress={onPress} style={{ alignItems: 'center', width: 86 }}>
    <View style={{ borderRadius: 29, padding: 3, backgroundColor: c.white, borderWidth: 2, borderColor: c.purple }}><Avatar kind={person.avatar} size={42} /></View>
    <Text numberOfLines={1} style={[ui.caption, { color: c.plum, maxWidth: 86, paddingHorizontal: 5, paddingVertical: 3, borderRadius: 9, overflow: 'hidden', backgroundColor: c.white }]}>{person.alias}</Text>
  </Pressable>;
}
