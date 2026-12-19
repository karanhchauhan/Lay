import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, Button, Icon, IconButton, Pill, TrackRow, ui } from './components';
import { MapCanvas } from './MapCanvas';
import { clusterFixtures, TRACKS } from './demo';
import { clusterSnapshot } from './domain';
import { visibleSong } from './links';
import { Chip, ContentState, Empty, Sheet, c, m, type ViewState } from './mobile';
import { visiblePosts } from './social';
import type { Zoom } from './contracts';
import type { SocialProps } from './ThreadsScreen';
import { PeopleHero } from './Surfaces';
import { SampleTasteDiscovery } from './SampleTasteDiscovery';

export function MapScreen({ state, now, reduced, seedTime, refresh, viewState, onRestore, onPrivacy, onSong, onListen, onThreads, onMessage }: Omit<SocialProps, 'onReport' | 'perform'> & { seedTime: number; refresh: () => void; viewState: ViewState; onRestore: () => void; onPrivacy: () => void; onSong: () => void; onListen: () => void; onThreads: () => void; onMessage: (alias:string)=>void }) {
  const [zoom, setZoom] = useState<Zoom>('district');
  const [selected, setSelected] = useState<string | null>(null);
  const space = state.spaces[state.active];
  const clusters = clusterSnapshot(clusterFixtures(seedTime), zoom, now);
  const group = clusters.find(item => item.region === selected);
  const song = visibleSong(space.sharedSong, space.visibility.listening, now);
  const teaser = visiblePosts(state)[0];
  return <>
    <PeopleHero/>
    <View style={m.between}><View style={m.chips}><Chip label="Around you" selected={zoom === 'district'} onPress={() => { setZoom('district'); setSelected(null); }} /><Chip label="Wider world" selected={zoom === 'wide'} onPress={() => { setZoom('wide'); setSelected(null); }} /></View><IconButton name="refresh-outline" label="Refresh sample map" onPress={refresh} /></View>
    <View style={{ borderRadius: 25, borderWidth: 1, borderColor: c.border, backgroundColor: c.white, overflow: 'hidden' }}>
      <View style={[m.between, { paddingHorizontal: 15, paddingVertical: 12 }]}><View style={m.row}><Icon name="layers-outline" color={c.purple} size={17} /><Text style={ui.h3}>A sample neighbourhood</Text></View><Pill>DEMO MAP</Pill></View>
      <ContentState state={viewState} onRestore={onRestore}>{clusters.length ? <MapCanvas model={{ source: 'illustration', clusters, zoom }} reduced={reduced} onSelect={group => setSelected(group.region)} /> : <Empty icon="time-outline" title="These moments have passed." detail="Sample activity expires after two minutes. Stale groups are never shown as current." action="Refresh sample groups" onPress={refresh} />}</ContentState>
      <Pressable accessibilityRole="button" accessibilityLabel="Why the map protects your location" onPress={onPrivacy} style={[m.row, { padding: 13, minHeight: 44 }]}><Icon name="shield-checkmark-outline" color={c.purple} size={16} /><Text style={[ui.caption, { flex: 1 }]}>Approximate groups. Never a person at a point.</Text><Icon name="chevron-forward" size={14} /></Pressable>
    </View>
    <SampleTasteDiscovery reduced={reduced} onMessage={onMessage}/>
    <View style={[m.card, m.purpleCard]}><Icon name="people-outline" color={c.purple} /><Text style={m.sectionTitle}>A shared interest. A real connection.</Text><Text style={ui.body}>Music, films, games, life. There’s more than one way to find your people.</Text><Text style={ui.small}>This map shows fictional groups. Real location is available only in the signed-in map; listening and taste matching are not connected yet.</Text><Button label="Find a conversation" onPress={onThreads} /></View>
    <View style={m.between}><Text style={m.sectionTitle}>A conversation to fall into</Text><Pressable accessibilityRole="button" onPress={onThreads} style={m.textAction}><Text style={ui.h3}>All threads</Text><Icon name="arrow-forward" size={16} /></Pressable></View>
    {teaser && <Pressable accessibilityRole="button" accessibilityLabel="Browse community conversations" onPress={onThreads} style={m.card}><View style={m.row}><Avatar kind={teaser.avatar} size={34} /><Text style={ui.caption}>/{teaser.community}</Text></View><Text style={m.postTitle}>{teaser.title}</Text><Text style={ui.small}>There’s more to you than your music taste.</Text></Pressable>}
    {!!selected && <Sheet title="A little pocket of sound" onClose={() => setSelected(null)} reduced={reduced}>
      {group ? <><Pill>FICTIONAL GROUP · NOT REAL LISTENERS</Pill><Text style={m.headline}>{group.countLabel} different stories.</Text><Text style={ui.h3}>{group.label}</Text><Text style={ui.body}>{group.mood}</Text><TrackRow track={TRACKS[group.region === 'west' ? 1 : group.region === 'east' ? 2 : 0]} detail="Original fictional song · not playable" /><Text style={ui.body}>In the connected version, this is where opted-in song shares could appear. No individual location or distance would be revealed.</Text><Button label="Explore conversations" secondary onPress={() => { setSelected(null); onThreads(); }} /></> : <Empty icon="time-outline" title="This group has expired." detail="Close this sheet and refresh the sample map to see fresh fictional groups." />}
    </Sheet>}
  </>;
}
