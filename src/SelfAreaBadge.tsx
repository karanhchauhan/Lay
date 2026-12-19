import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Avatar, ui } from './components';
import { c } from './mobile';
import type { AvatarKind } from './catalog';
import type { CoarseArea } from './nearbyLocation';
import { privateAreaCenter } from './privateSelfArea';

export function usePrivateAreaCenter(area: CoarseArea | null | undefined) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!privateAreaCenter(area, Date.now())) return;
    const timer = setTimeout(() => refresh(v => v + 1), area!.expiresAt - Date.now() + 1);
    return () => clearTimeout(timer);
  }, [area?.cell, area?.observedAt, area?.expiresAt]);
  return privateAreaCenter(area, Date.now());
}

export function SelfAreaBadge({ avatar }: { avatar: AvatarKind }) {
  return <View pointerEvents="none" accessible accessibilityRole="image"
    accessibilityLabel="Your avatar at the centre of your approximate area. Only visible to you, not an exact location."
    testID="private-self-area-avatar" style={{ width: 160, alignItems: 'center', gap: 5 }}>
    <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center', borderRadius: 48,
      backgroundColor: '#DCCCED99', borderColor: c.purple, borderWidth: 1, borderStyle: 'dashed' }}>
      <View style={{ padding: 4, borderRadius: 28, backgroundColor: c.white, borderWidth: 1, borderColor: c.border }}>
        <Avatar kind={avatar} size={64} />
      </View>
    </View>
    <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: c.white,
      borderWidth: 1, borderColor: c.border }}><Text style={[ui.caption, { color: c.plum, fontSize: 12, fontWeight: '700' }]}>You · approximate</Text></View>
  </View>;
}
