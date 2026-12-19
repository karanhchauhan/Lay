import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect, Ellipse } from 'react-native-svg';
import type { Cluster, MapRendererModel } from './contracts';
import { Avatar, Icon, Pulse } from './components';
import { theme } from './theme';

// Fixed canvas positions are decorative pixels/percentages, never geography.
const layout = { west: { left: '23%', top: '29%' }, central: { left: '48%', top: '65%' }, east: { left: '76%', top: '25%' } } as const;
export function MapCanvas({ model, reduced, onSelect }: { model: MapRendererModel; reduced: boolean; onSelect: (cluster: Cluster) => void }) {
  return <View style={s.canvas}>
    <View style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 800 520" preserveAspectRatio="xMidYMid slice">
        <Rect width="800" height="520" fill="#EEE7F3" />
        <Path d="M0 100 Q120 40 210 125 T380 190 L350 360 Q145 230 0 295Z" fill="#E0E9D9" />
        <Path d="M570 0 Q540 110 670 160 L800 130 V0Z M590 480 Q660 390 800 440 V520 H590Z" fill="#E0E8DA" />
        <Path d="M-30 330 C120 170 280 425 405 258 S660 20 840 214" stroke="#D5C3E6" strokeWidth="85" fill="none" />
        <Path d="M-30 330 C120 170 280 425 405 258 S660 20 840 214" stroke="#DDD0EA" strokeWidth="62" fill="none" />
        {Array.from({ length: 42 }, (_, i) => {
          const x = (i % 7) * 125 + 8; const y = Math.floor(i / 7) * 101 + 2;
          return <Rect key={i} x={x} y={y} width={56 + (i % 3) * 12} height={39 + (i % 2) * 14} rx="9" fill={i % 4 === 0 ? '#DED3E6' : '#E5DCEB'} transform={'rotate(-12 ' + x + ' ' + y + ')'} />;
        })}
        <Path d="M-30 80 L860 490 M-50 410 L550 -40 M100 560 L760 -40 M-20 20 L450 550 M390 -20 L780 540" stroke="#FBF8FD" strokeWidth="14" fill="none" />
        <Path d="M-30 80 L860 490 M-50 410 L550 -40 M100 560 L760 -40" stroke="#D9CEE3" strokeWidth="1" fill="none" />
        <Path d="M0 210 L800 400 M0 495 L800 90 M210 -10 L760 520" stroke="#FAF7FC" strokeWidth="7" fill="none" />
        <Ellipse cx="164" cy="140" rx="74" ry="53" fill="#CEDDC7" opacity=".75" />
        <Ellipse cx="677" cy="75" rx="72" ry="42" fill="#CEDDC7" opacity=".65" />
      </Svg>
    </View>
    <Text style={[s.landmark, { top: '10%', left: '10%' }]}>GARDEN QUARTER</Text>
    <Text style={[s.landmark, { bottom: '20%', right: '9%' }]}>OLD TOWN</Text>
    <Text style={[s.riverLabel, { top: '49%', left: '32%' }]}>the slow river</Text>
    {model.clusters.map((cluster, i) => <View key={cluster.region} style={[s.cluster, model.zoom === 'wide' ? { left: '50%', top: '40%' } : layout[cluster.region]]}>
      <View style={s.halo} />
      <Pressable accessibilityRole="button" accessibilityLabel={'Explore ' + cluster.label + ', ' + cluster.countLabel + ' sample listeners'} onPress={() => onSelect(cluster)} style={s.bubble}>
        <Avatar kind={(['moon', 'leaf', 'star'] as const)[i % 3]} size={48} /><View style={s.count}><Text style={s.countText}>{cluster.countLabel}</Text></View>
      </Pressable>
      <View style={s.clusterLabel}><Pulse reduced={reduced} /><Text style={s.clusterText}>{cluster.label}</Text></View>
    </View>)}
    <View style={s.legend}><Icon name="layers-outline" size={13} /><Text style={s.legendText}>Illustrative map · fictional groups · no GPS</Text></View>
  </View>;
}
const s = StyleSheet.create({
  canvas: { flex: 1, minHeight: 360, overflow: 'hidden', backgroundColor: '#EEE7F3' },
  landmark: { position: 'absolute', color: '#92859B', letterSpacing: 1.7, fontSize: 9, fontFamily: theme.fonts.bold },
  riverLabel: { position: 'absolute', color: '#9C83B0', fontFamily: theme.fonts.medium, fontSize: 12, transform: [{ rotate: '-27deg' }] },
  cluster: { position: 'absolute', width: 1, height: 1, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 116, height: 116, borderRadius: 58, borderWidth: 1, borderColor: '#B797D448', backgroundColor: '#CFB8E73D' },
  bubble: { padding: 5, borderRadius: 24, backgroundColor: 'white', borderWidth: 1, borderColor: '#E0D6E9', boxShadow: '0px 7px 20px #5C347520' },
  count: { position: 'absolute', right: -12, top: -9, borderRadius: 12, backgroundColor: theme.colors.plum, paddingHorizontal: 7, paddingVertical: 4, borderWidth: 2, borderColor: '#fff' },
  countText: { fontFamily: theme.fonts.bold, color: '#fff', fontSize: 10 },
  clusterLabel: { position: 'absolute', top: 38, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFFEE', paddingVertical: 6, paddingHorizontal: 6, borderRadius: 16, width: 122, justifyContent: 'center' },
  clusterText: { fontFamily: theme.fonts.bold, fontSize: 9, color: theme.colors.plum },
  legend: { position: 'absolute', bottom: 14, left: 14, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#FFFFFFE8', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  legendText: { fontFamily: theme.fonts.medium, fontSize: 9, color: theme.colors.muted },
});
