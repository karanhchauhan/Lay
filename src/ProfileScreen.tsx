import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, AvatarPicker, Button, Control, Icon, Pill, ui } from './components';
import { Chip, Field, Sheet, c, m } from './mobile';
import type { AvatarKind } from './social';
import type { SocialProps } from './ThreadsScreen';
import { MatchCardEntry } from './MatchCardStudio';
import { AniListPanel } from './AniListPanel';

export function ProfileScreen({ state, perform, reduced, reducedPreference, setReduced, onSwitch, onExport, onDelete, onSpotify, onPreview }: Omit<SocialProps, 'now' | 'onReport'> & { reducedPreference: boolean; setReduced: (value: boolean) => void; onSwitch: () => void; onExport: () => void; onDelete: () => void; onSpotify: () => void; onPreview: () => void }) {
  const space = state.spaces[state.active];
  const [editing, setEditing] = useState(false);
  const [alias, setAlias] = useState(''); const [bio, setBio] = useState(''); const [avatar, setAvatar] = useState<AvatarKind>('moon'); const [error, setError] = useState('');
  const [safety, setSafety] = useState(false);
  return <>
    <View><Text style={m.eyebrow}>YOUR MAIN ACCOUNT</Text><Text accessibilityRole="header" style={m.headline}>A little more you.</Text></View>
    <View style={[m.card,m.purpleCard]}><View style={m.row}><Avatar kind={space.profile.avatar} size={72}/><View style={{flex:1,gap:5}}><Text style={m.sectionTitle}>{space.profile.alias}</Text><Pill>MAIN PROFILE</Pill></View></View><Text style={ui.body}>{space.profile.bio}</Text><Button label="Edit this profile" secondary icon="create-outline" onPress={()=>{setAlias(space.profile.alias);setBio(space.profile.bio);setAvatar(space.profile.avatar);setError('');setEditing(true);}}/><Button label="Visit Threads" secondary icon="chatbubbles-outline" onPress={onSwitch}/><Text style={ui.caption}>Threads assigns its own stable username and avatar. Its inbox stays inside Threads.</Text></View>
    <MatchCardEntry reduced={reduced} />
    <AniListPanel reduced={reduced} />
    <View style={m.card}><Text style={m.sectionTitle}>Seen on your terms.</Text>
      <Control label="Area visibility" detail="Allow only grouped area discovery. No location is collected in this preview." value={space.visibility.area} onChange={value => perform({ type: 'visibility', key: 'area', value })} />
      <Text style={ui.h3}>Listening visibility · off</Text><Text style={ui.small}>Spotify isn’t connected. No listening activity or playback history is shared.</Text>
      <Control label="Reduce motion" detail="Pause decorative animation. Your device’s preference also applies." value={reducedPreference} onChange={setReduced} />
      <Text style={ui.caption}>Sharing starts off at every launch and is withdrawn when switching personas.</Text>
    </View>
    <View style={m.card}><View style={m.between}><Text style={m.sectionTitle}>Music connection</Text><Pill>NOT CONNECTED</Pill></View><Text style={ui.body}>Lay works without Spotify. Automatic listening status needs approved Spotify access; there is no manual link-paste setup.</Text><Button label="Spotify access & limitations" secondary onPress={onSpotify} /></View>
    <View style={m.card}><Text style={m.sectionTitle}>Your boundaries matter.</Text><Text style={ui.small}>{state.blocked.length} blocked · {space.muted.length} muted · {state.reports.length} local reports</Text><Button label="Manage hidden people" secondary icon="shield-checkmark-outline" onPress={() => setSafety(true)} /><Button label="Export this persona’s local data" secondary icon="download-outline" onPress={onExport} /><Button label="Clear all local preview data" secondary icon="trash-outline" onPress={onDelete} /></View>
    <View style={m.card}><Text style={m.sectionTitle}>A small note about this build</Text><Text style={ui.small}>Lay is a mobile app. The browser is only a development preview. Posts, chats, reports and map groups here are local samples—not a live social network.</Text><Text style={ui.small}>Only the welcome and reduced-motion preferences are saved on this device. Content and aliases reset on restart.</Text><Button label="Developer preview states" secondary icon="construct-outline" onPress={onPreview} /></View>
    <Text style={[ui.caption, { textAlign: 'center' }]}>lay · derived from laya{ '\n' }Find your people. Be all of you.{ '\n' }Mobile preview 0.2.0</Text>
    {editing && <Sheet title="A profile that feels like you" onClose={() => setEditing(false)} reduced={reduced}><Text style={ui.small}>Only this persona changes. Don’t reuse identifying details if you want to keep your personas separate.</Text><AvatarPicker value={avatar} onChange={setAvatar} /><Field label="Alias" value={alias} onChange={setAlias} maxLength={24} /><Field label="A little about you" value={bio} onChange={setBio} maxLength={160} multiline />{!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}<Button label="Save local profile" onPress={() => { const error = perform({ type: 'profile', alias, bio, avatar }); setError(error ?? ''); if (!error) setEditing(false); }} /></Sheet>}
    {safety && <Sheet title="Your safety controls" onClose={() => setSafety(false)} reduced={reduced}><Text style={ui.body}>Blocks apply across both personas. Muting affects only this persona’s thread feed. All controls are local to this preview session.</Text><Text style={m.sectionTitle}>Blocked in both personas</Text>{state.blocked.length ? state.blocked.map(alias => <View key={alias} style={m.between}><Text style={ui.h3}>{alias}</Text><Button label={'Unblock ' + alias} secondary onPress={() => perform({ type: 'unblock', alias })} /></View>) : <Text style={ui.small}>No blocked authors.</Text>}<Text style={m.sectionTitle}>Muted in this persona</Text>{space.muted.length ? space.muted.map(alias => <View key={alias} style={m.between}><Text style={ui.h3}>{alias}</Text><Button label={'Unmute ' + alias} secondary onPress={() => perform({ type: 'unmute', alias })} /></View>) : <Text style={ui.small}>No muted authors.</Text>}<Text style={ui.caption}>Reports are stored locally, not submitted. A connected moderation service is required before launch.</Text></Sheet>}
  </>;
}
