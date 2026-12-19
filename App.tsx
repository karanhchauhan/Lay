import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Linking, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts, Manrope_400Regular, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Avatar, Button, Control, Icon, IconButton, Pill, TrackRow, ui, useReducedMotion } from './src/components';
import { Chip, Field, Sheet, c, m, type ViewState } from './src/mobile';
import { createSocialState, exportSpace, REPORT_REASONS, transition, type Action, type ReportReason, type SocialState } from './src/social';
import { MapScreen } from './src/MapScreen';
import { ThreadsScreen } from './src/ThreadsScreen';
import { ChatsScreen } from './src/ChatsScreen';
import { ProfileScreen } from './src/ProfileScreen';
import { ErrorBoundary } from './src/ErrorBoundary';
import { openSharedSong, visibleSong } from './src/links';
import { loadPreferences, storePreferences } from './src/preferences';
import { DEFAULT_PREFERENCES, type Preferences } from './src/preferencesData';
import { mockSpotify, SCENARIOS } from './src/demo';
import { presenceMessage, publicPresence, safePresence } from './src/domain';
import { ROUTES, type Route } from './src/theme';
import type { Presence } from './src/contracts';
import { AuthGate } from './src/AuthGate';
import { randomUUID } from 'expo-crypto';
import { appTransition, createAppState, personaForRoute } from './src/identityContext';
import { ThreadSpace } from './src/ThreadSpace';
import { ThreadsCloudTransition } from './src/ThreadsEntrance';
import { LiveChats } from './src/LiveChats';
import { ScreenGlow } from './src/Surfaces';
import { SelfAreaPreview } from './src/SelfAreaPreview';

type Dialog = 'welcome' | 'privacy' | 'switch' | 'song' | 'listen' | 'report' | 'export' | 'delete' | 'spotify' | 'preview' | null;
const titles = { welcome: 'Welcome to lay.', privacy: 'Your boundaries', switch: 'A different side of you', song: 'A song worth sharing', listen: 'Listen to the same song', report: 'Make this a safer space', export: 'Your local data', delete: 'Clear this preview?', spotify: 'Spotify, on your terms', preview: 'Developer preview states' };

export default function App() {
  const [loaded, error] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold });
  if (!loaded && !error) return <View style={[m.root, m.empty]}><ActivityIndicator accessibilityLabel="Loading Lay" color={c.purple} /></View>;
  const selfAreaPreview = __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('self-area-preview') === '1';
  return <SafeAreaProvider><ErrorBoundary>{selfAreaPreview ? <SelfAreaPreview /> : <AuthGate demo={<Shell />} />}</ErrorBoundary></SafeAreaProvider>;
}

function Shell() {
  const [state, setState] = useState<SocialState>(() => createAppState(Date.now(),randomUUID()));
  const stateRef = useRef(state);
  const [sessionKey, setSessionKey] = useState(0);
  const [route, setRoute] = useState<Route>('map');
  const [mainChatTarget,setMainChatTarget]=useState<string|null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [seedTime, setSeedTime] = useState(Date.now);
  const [viewState, setViewState] = useState<ViewState>('ready');
  const [notice, setNotice] = useState(''); const [error, setError] = useState('');
  const [songURL, setSongURL] = useState(''); const [songLabel, setSongLabel] = useState('');
  const [reportAlias, setReportAlias] = useState(''); const [reason, setReason] = useState<ReportReason>('Harassment');
  const [opening, setOpening] = useState(false);
  const [playback, setPlayback] = useState<Presence>(() => safePresence('not-linked'));
  const [background, setBackground] = useState(false);
  const storageQueue = useRef(Promise.resolve());
  const scroll = useRef<ScrollView>(null);
  const generation = useRef(0);
  const reduced = useReducedMotion(preferences.reducedMotion);
  const space = state.spaces[state.active];
  const song = visibleSong(space.sharedSong, space.visibility.listening, now);
  const safePlayback = publicPresence(playback, { area: false, listening: true }, now);
  const perform = (action: Action): string | undefined => {
    const result = appTransition(stateRef.current, action, Date.now());
    if (!result.error) { stateRef.current = result.state; setState(result.state); }
    return result.error;
  };
  useEffect(() => {
    let alive = true;
    loadPreferences().then(value => { if (alive) { setPreferences(value); if (!value.welcomed) setDialog('welcome'); } })
      .catch(() => { if (alive) { setDialog('welcome'); setNotice('Device preferences could not be read. Privacy starts off; the preview still works.'); } })
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; generation.current++; };
  }, []);
  useEffect(() => {
    const timer = setInterval(() => { if (AppState.currentState === 'active' || Platform.OS === 'web') setNow(Date.now()); }, 5000);
    const subscription = AppState.addEventListener('change', value => { setBackground(value !== 'active' && Platform.OS !== 'web'); if (value === 'active') setNow(Date.now()); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { if (route !== 'map') { navigate('map'); return true; } return false; });
    return () => subscription.remove();
  }, [route]);
  const savePreferences = (value: Preferences | null) => {
    setPreferences(value ?? { ...DEFAULT_PREFERENCES });
    // Serialize storage: a late save must never undo a later deletion.
    storageQueue.current = storageQueue.current.catch(() => {}).then(() => storePreferences(value)).catch(() => setNotice('Could not save device preferences. They will reset when you restart.'));
  };
  const close = () => { setDialog(null); setError(''); };
  const open = (value: Dialog) => { setError(''); setDialog(value); };
  const navigate = (next: Route) => { perform({type:'switch',persona:personaForRoute(next)});setDialog(null);setRoute(next);setError('');setNotice('');scroll.current?.scrollTo({y:0,animated:false}); };
  const refresh = () => { const time = Date.now(); setNow(time); setSeedTime(time); setViewState('ready'); };
  const openSong = () => { setSongURL(space.sharedSong?.url ?? ''); setSongLabel(space.sharedSong?.label ?? ''); open('song'); };
  const report = (alias: string) => { setReportAlias(alias); setReason('Harassment'); open('report'); };
  const clear = () => {
    const initial = createAppState(Date.now(),randomUUID()); stateRef.current = initial; setState(initial); setSessionKey(value => value + 1);
    generation.current++; setPlayback(safePresence('not-linked')); savePreferences(null); setSongURL(''); setSongLabel(''); setReportAlias(''); setOpening(false); close(); navigate('map'); refresh();
    setNotice('Local posts, messages, profiles, reports and preferences cleared. Fresh fictional samples are shown; sharing is off.');
  };
  const listen = async () => {
    const current = stateRef.current.spaces[stateRef.current.active];
    if (!current.sharedSong || opening) return;
    setOpening(true); setError('');
    const result = await openSharedSong(current.sharedSong, current.visibility.listening, true, Date.now(), url => Linking.openURL(url));
    setOpening(false);
    if (result === 'opened') { close(); setNotice('Spotify opened. Press play there. Lay has not started or synchronized playback.'); }
    else setError(result === 'expired' ? 'This share has expired or was withdrawn. Add the song again if you want to open it.' : 'Could not open Spotify. Check your connection, then try again.');
  };
  const loadScenario = async (key: string) => {
    const request = ++generation.current; setPlayback(safePresence('loading'));
    const result = await mockSpotify.playback(key, Date.now());
    if (request === generation.current) { setPlayback(result); setNow(Date.now()); }
  };
  const controls = <><Control label="Area visibility" detail="Grouped areas only. No GPS is requested in this preview." value={space.visibility.area} onChange={value => perform({ type: 'visibility', key: 'area', value })} /><Control label="Listening visibility" detail="Allow an expiring song-link preview. This does not connect to Spotify." value={space.visibility.listening} onChange={value => perform({ type: 'visibility', key: 'listening', value })} /></>;

  if (!ready) return <View style={[m.root, m.empty]}><ActivityIndicator accessibilityLabel="Loading local preferences" color={c.purple} /></View>;
  return <SafeAreaView style={m.root} edges={['top', 'bottom']}><StatusBar style="dark" />
    <View style={m.frame} importantForAccessibility={background ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={background}>
      <ScreenGlow threads={route==='threads'}/>
      <View style={[m.header,{backgroundColor:'transparent'}]}><Pressable accessibilityRole="button" accessibilityLabel="Lay home" onPress={() => navigate('map')}><Text style={m.logo}>lay</Text></Pressable><View style={{ flex: 1 }} /><Text style={ui.caption}>{route==='threads'?'THREADS':'YOUR MAIN SPACE'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Open main account" onPress={()=>navigate('profile')}><Avatar kind={space.profile.avatar} size={34}/></Pressable><IconButton name="shield-checkmark-outline" label="Open privacy controls" onPress={() => open('privacy')} /></View>
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={m.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Pill>SAMPLE DATA</Pill>
        {!!notice && <View style={m.softNotice} accessibilityLiveRegion="polite"><Text style={[ui.small, { flex: 1 }]}>{notice}</Text><IconButton name="close" label="Dismiss notification" onPress={() => setNotice('')} /></View>}
        <View key={state.active + '-' + sessionKey + '-' + route} style={{ gap: 19 }}>
          {route === 'map' && <MapScreen state={state} now={now} reduced={reduced} seedTime={seedTime} refresh={refresh} viewState={viewState} onRestore={refresh} onPrivacy={() => open('privacy')} onSong={openSong} onListen={() => open('listen')} onThreads={() => navigate('threads')} onMessage={alias=>{navigate('chats');setMainChatTarget(alias);}} />}
          {route === 'threads' && <ThreadSpace state={state} perform={async action=>action.type==='choose-threads-identity'?'Sign in to choose a Threads identity.':perform(action)} reduced={reduced} onReport={report} onRefresh={()=>setViewState('ready')} viewState={viewState}/>}
          {route === 'chats' && <LiveChats context="main" state={state} perform={async action=>action.type==='choose-threads-identity'?'Sign in to choose a Threads identity.':perform(action)} busy={false} reduced={reduced} onReport={report} initialAlias={mainChatTarget} onOpened={()=>setMainChatTarget(null)} onExplore={()=>navigate('map')} offline={viewState==='offline'}/>}
          {route === 'profile' && <ProfileScreen state={state} perform={perform} reduced={reduced} reducedPreference={preferences.reducedMotion} setReduced={value => savePreferences({ ...preferences, reducedMotion: value })} onSwitch={()=>navigate('threads')} onExport={() => open('export')} onDelete={() => open('delete')} onSpotify={() => open('spotify')} onPreview={() => open('preview')} />}
        </View>
      </ScrollView>
      <View accessibilityRole="tablist" style={m.nav}>{ROUTES.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.label} aria-selected={route === item.key} accessibilityState={{ selected: route === item.key }} onPress={() => navigate(item.key)} style={({ pressed }) => [m.tab, route === item.key && { backgroundColor: c.lilac }, pressed && { opacity: .7 }]}><Icon name={item.icon} size={22} color={route === item.key ? c.purple : c.muted} /><Text style={[m.tabText, route === item.key && { color: c.plum }]}>{item.label}</Text></Pressable>)}</View>
      <ThreadsCloudTransition active={route==='threads'&&!background} reduced={reduced}/>
    </View>
    {background && <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: c.canvas, alignItems: 'center', justifyContent: 'center' }}><Text style={m.logo}>lay</Text><Text style={ui.small}>Your space stays yours.</Text></View>}
    {dialog && !background && <Sheet title={titles[dialog]} onClose={close} reduced={reduced}>
      {dialog === 'welcome' && <><View style={[m.row, { justifyContent: 'center', paddingVertical: 15 }]}><Avatar kind="leaf" size={55} /><Avatar size={76} /><Avatar kind="star" size={55} /></View><Text style={m.headline}>Find your people.{ '\n' }Be all of you.</Text><Text style={ui.body}>Shared interests bring you here. A conversation makes you stay. Explore as yourself or through a separate anonymous persona.</Text><View style={m.card}><Text style={ui.h3}>Private before anything else.</Text><Text style={ui.small}>Location and listening start off. No taste quiz. No Spotify account needed.</Text><Text style={ui.small}>This is a mobile preview with fictional people. Posts and chats stay in this app session and disappear on restart.</Text></View><Button label="Step inside Lay" icon="arrow-forward-outline" onPress={() => { savePreferences({ ...preferences, welcomed: true }); close(); }} /></>}
      {dialog === 'privacy' && <><Pill>{state.active.toUpperCase() + ' PERSONA'}</Pill><Text style={ui.body}>Your map shows fictional groups, never exact people or distances. These controls don’t request device permissions or publish anything.</Text>{controls}<Text style={ui.small}>Sharing switches off when you change personas or restart. There is no public link between your two profiles.</Text><Button label="Done" onPress={close} /></>}
      {dialog === 'switch' && <><Text style={ui.body}>Public and anonymous profiles have separate posts, saves and conversations. Drafts close when switching. Blocks still apply across both.</Text>{(['anonymous', 'public'] as const).map(persona => <Pressable key={persona} accessibilityRole="button" accessibilityLabel={'Use ' + persona + ' persona'} accessibilityState={{ selected: persona === state.active }} onPress={() => { const changed = persona !== state.active; perform({ type: 'switch', persona }); generation.current++; setPlayback(safePresence('not-linked')); setSongURL(''); setSongLabel(''); close(); if (changed) setNotice('Persona switched. Area and listening sharing are off.'); }} style={[m.card, persona === state.active && m.purpleCard]}><View style={m.row}><Avatar kind={state.spaces[persona].profile.avatar} /><View style={{ flex: 1 }}><Text style={ui.h3}>{state.spaces[persona].profile.alias}</Text><Text style={ui.small}>{persona === 'anonymous' ? 'Anonymous · a separate alias' : 'Public · your chosen identity'}</Text></View><Icon name={persona === state.active ? 'checkmark-circle' : 'chevron-forward'} color={c.purple} /></View></Pressable>)}<Text style={ui.caption}>Only you see this switcher. No private account or Spotify identity is connected.</Text></>}
      {dialog === 'song' && <><Text style={ui.body}>Paste a direct Spotify track link. Someone opening the same link can listen to the same song in Spotify—independently, not synchronized.</Text><Text style={ui.small}>For now this is your private local preview, not a share to nearby users. No Spotify API, login or metadata lookup is used.</Text><Control label="Listening visibility" detail="Allow this local song-link preview for up to ten minutes." value={space.visibility.listening} onChange={value => perform({ type: 'visibility', key: 'listening', value })} /><Field label="Spotify track link" value={songURL} onChange={setSongURL} placeholder="https://open.spotify.com/track/…" maxLength={2048} /><Field label="A title for this share" value={songLabel} onChange={setSongLabel} placeholder="The song I keep coming back to" maxLength={100} /><Button label="Add local song share" icon="musical-notes-outline" disabled={!songURL.trim() || !space.visibility.listening} onPress={() => { const error = perform({ type: 'share-song', url: songURL, label: songLabel }); setError(error ?? ''); if (!error) { setNow(Date.now()); close(); setNotice('Song link added locally for ten minutes. No nearby user received it.'); } }} />{space.sharedSong && <Button label="Remove shared song" secondary onPress={() => { perform({ type: 'clear-song' }); setSongURL(''); setSongLabel(''); close(); }} />}<Text style={ui.caption}>Tracking parameters are removed. Profile, playlist, Jam and shortened links aren’t accepted here. A valid format does not guarantee the track is available.</Text></>}
      {dialog === 'listen' && <><Icon name="musical-notes-outline" size={35} color={c.purple} /><Text style={m.headline}>{song?.label ?? 'This song share has expired.'}</Text><Text style={ui.body}>You’re leaving Lay to open Spotify. Your Spotify account, privacy settings, regional availability and playback rules apply there.</Text><Text style={ui.small}>This does not connect your account to Lay, join a Jam, or start synchronized playback. Press play in Spotify.</Text>{song && <Text selectable style={ui.small}>{song.url}</Text>}<Button label={opening ? 'Opening Spotify…' : 'Continue to Spotify'} icon="open-outline" disabled={opening || !song} onPress={() => void listen()} /><Button label="Stay in Lay" secondary onPress={close} /></>}
      {dialog === 'report' && <><Text style={ui.body}>Record a concern about {reportAlias}. This hides the author across both personas in this session.</Text><View style={m.chips}>{REPORT_REASONS.map(value => <Chip key={value} label={value} selected={reason === value} onPress={() => setReason(value)} />)}</View><View style={m.softNotice}><Text style={ui.small}>Local preview only. No moderator receives this report, and no response is promised.</Text></View><Button label="Record local report and block" onPress={() => { const error = perform({ type: 'report', alias: reportAlias, reason }); setError(error ?? ''); if (!error) { close(); setNotice('Report recorded locally and author blocked. Nothing was submitted externally.'); } }} /></>}
      {dialog === 'export' && <><Text style={ui.body}>Only this persona’s local data is included. Private message bodies and your other persona are omitted.</Text><Text selectable style={[ui.small, { backgroundColor: c.lilac, borderRadius: 15, padding: 14 }]}>{JSON.stringify(exportSpace(state), null, 2)}</Text>{Platform.OS !== 'web' && <Button label="Share this export" icon="share-outline" onPress={() => { void Share.share({ message: JSON.stringify(exportSpace(state), null, 2), title: 'Lay local data export' }).catch(() => setError('Could not open the share sheet. You can select and copy the text instead.')); }} />}<Text style={ui.caption}>You can select and copy this text. Sharing it outside Lay may reveal information you’ve entered.</Text></>}
      {dialog === 'delete' && <><Text style={ui.body}>Clear both local personas, your posts and replies, messages, saved threads, blocks, reports, song links, and saved device preferences.</Text><Text style={ui.small}>This cannot be undone. Fresh fictional samples will replace this session. No real account exists to delete.</Text><Button label="Clear all local data" icon="trash-outline" onPress={clear} /><Button label="Keep my session" secondary onPress={close} /></>}
      {dialog === 'spotify' && <><Pill>OPTIONAL · NOT CONNECTED</Pill><Text style={ui.body}>You can open a song link without connecting Spotify. Automated listening data and taste matching remain on hold pending platform access and policy clarification.</Text><Text style={ui.small}>Development access currently allows five allowlisted users and requires an eligible Premium app owner. Wider access needs separate approval.</Text><Text style={ui.small}>Lay requests no Spotify permissions or tokens in this build. The feasibility record in the source includes the official references and restrictions.</Text><Button label="Keep exploring" onPress={close} /></>}
      {dialog === 'preview' && <><Text style={ui.body}>Test Map, Threads and Chats with predictable states. Profile and privacy controls stay available.</Text><View style={m.chips}>{(['ready', 'loading', 'empty', 'error', 'offline'] as const).map(value => <Chip key={value} label={value} selected={viewState === value} onPress={() => { setViewState(value); close(); setNotice('Preview state: ' + value + '. Open Map, Threads or Chats to inspect it.'); }} />)}</View><Text style={m.sectionTitle}>Spotify response fixtures</Text><Text style={ui.small}>These never make provider requests. No sample playback is published.</Text><View style={m.chips}>{SCENARIOS.map(value => <Chip key={value.key} label={value.label} selected={false} onPress={() => void loadScenario(value.key)} />)}</View><Text accessibilityLiveRegion="polite" style={ui.h3}>{presenceMessage(safePlayback, now)}</Text>{safePlayback.track && <TrackRow track={safePlayback.track} detail="Fictional observation only" />}<Text style={ui.caption}>Source: {safePlayback.source} · state: {safePlayback.status}</Text><Button label="Clear sample observation" secondary onPress={() => { generation.current++; setPlayback(safePresence('not-linked')); }} /></>}
      {!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}
    </Sheet>}
  </SafeAreaView>;
}
