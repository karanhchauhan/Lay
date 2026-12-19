import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { randomUUID } from 'expo-crypto';
import type { Session } from '@supabase/supabase-js';
import { backend } from './backend';
import { Avatar, AvatarPicker, Button, Icon, IconButton, Pill, ui, useReducedMotion } from './components';
import { Chip, Field, Sheet, c, m } from './mobile';
import { REPORT_REASONS, type AvatarKind, type Persona, type ReportReason, type SocialState } from './social';
import { safeServiceError } from './runtimeConfig';
import { CommandTicket, readSnapshot, type LiveAction } from './liveCommands';
import { NearbyMap } from './NearbyMap';
import { NEARBY_BETA_ENABLED } from './nearbyPresenceClient';
import { LiveChats } from './LiveChats';
import { MatchCardEntry } from './MatchCardStudio';
import { AniListPanel } from './AniListPanel';

import { ROUTES, type Route } from './theme';
import { canActInContext, matchesRoute, personaForRoute } from './identityContext';
import { ThreadSpace } from './ThreadSpace';
import { ThreadsCloudTransition } from './ThreadsEntrance';
import { PeopleHero, ScreenGlow } from './Surfaces';
import { AVATARS } from './catalog';
import { assertPublicPayload } from './domain';
import { SampleTasteDiscovery } from './SampleTasteDiscovery';
import { loadPreferences, storePreferences } from './preferences';
import { DEFAULT_PREFERENCES, type Preferences } from './preferencesData';

type Perform = (action: LiveAction) => Promise<string | undefined>;
type PanelProps = { state: SocialState; perform: Perform; busy: boolean; reduced: boolean };

export function LiveShell({ session }: { session: Session }) {
  const [state, setState] = useState<SocialState | null>(null);
  const [persona, setPersona] = useState<Persona>('public');
  const [route, setRoute] = useState<Route>('map');
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(''); const [lastUpdated, setLastUpdated] = useState(0);
  const [dialog, setDialog] = useState<'privacy' | 'report' | null>(null);
  const [reportAlias, setReportAlias] = useState(''); const [reason, setReason] = useState<ReportReason>('Harassment');
  const [background, setBackground] = useState(false);
  const ticket = useRef(new CommandTicket()); const generation = useRef(0); const mounted = useRef(true);
  const activePersona = useRef<Persona>('public'); const refreshing = useRef(false);
  const locationOffered = useRef(false);
  const [preferences,setPreferences]=useState<Preferences>(DEFAULT_PREFERENCES);
  const reduced = useReducedMotion(preferences.reducedMotion);
  useEffect(()=>{let alive=true;void loadPreferences().then(value=>{if(alive)setPreferences(value);}).catch(()=>{});return()=>{alive=false;};},[]);
  const setReduced=async(value:boolean)=>{const next={...preferences,reducedMotion:value};setPreferences(next);try{await storePreferences(next);}catch{setError('Could not save the motion setting on this device.');}};
  const refresh = async (next: Persona = personaForRoute(route)) => {
    if (!backend || refreshing.current || ticket.current.blocked) return;
    refreshing.current = true; const version = ++generation.current; setLoading(true);
    try {
      const { data, error } = await backend.rpc('lay_snapshot', { p_persona: next });
      if (error) throw error;
      const value = readSnapshot(data, next);
      if (mounted.current && version === generation.current) { setState(value); setPersona(next); activePersona.current = next; setError(''); setLastUpdated(Date.now()); }
    } catch (e) { if (mounted.current && version === generation.current) setError(safeServiceError(e)); }
    finally { refreshing.current = false; if (mounted.current && version === generation.current) setLoading(false); }
  };
  const perform: Perform = async action => {
    if (!backend || refreshing.current) return 'Wait for the refresh to finish.';
    if (!matchesRoute(state,route) || !canActInContext(activePersona.current,action.type)) return 'Open the correct space for this action.';
    let request: string;
    try { request = ticket.current.begin(activePersona.current, action, randomUUID); }
    catch (e) { const message = (e as Error).message; setError(message); return message; }
    const version = ++generation.current; const selected = activePersona.current;
    setBusy(true); setError('');
    try {
      const result = action.type==='choose-threads-identity'
        ? await backend.rpc('lay_choose_threads_identity',{p_alias:action.alias,p_avatar:action.avatar})
        : await backend.rpc('lay_command', { p_persona: selected, p_action: action, p_request: request });
      if (result.error) {
        const confirmed = result.status >= 400 && result.status < 500;
        ticket.current.finish(confirmed);
        const message = confirmed ? safeServiceError(result.error) : 'Delivery is unconfirmed. Retry this same action unchanged; Lay will not duplicate it.';
        if (mounted.current) setError(message); return message;
      }
      const next = readSnapshot(result.data, selected); ticket.current.finish(true);
      if (mounted.current && generation.current === version) { setState(next); setLastUpdated(Date.now()); }
      return undefined;
    } catch {
      ticket.current.finish(false);
      const message = 'Delivery is unconfirmed. Retry this same action unchanged; Lay will not duplicate it.';
      if (mounted.current) setError(message); return message;
    } finally { if (mounted.current) setBusy(false); }
  };
  useEffect(() => {
    mounted.current = true; void refresh();
    const app = AppState.addEventListener('change', value => setBackground(value === 'background'));
    const visibility = () => setBackground(document.visibilityState !== 'visible');
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', visibility);
    return () => { mounted.current = false; generation.current++; app.remove(); if (Platform.OS === 'web') document.removeEventListener('visibilitychange', visibility); };
  }, []);
  useEffect(() => { const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (route !== 'map') { void navigate('map'); return true; } return false; }); return () => sub.remove(); }, [route]);
  const signOut = async () => {
    if (busy || !backend) return;
    setBusy(true);
    try { const { error } = await backend.auth.signOut({ scope: 'local' }); if (error) throw error; }
    catch (e) { if (mounted.current) { setError(safeServiceError(e)); setBusy(false); } }
  };
  const navigate = async (next: Route) => {
    if (ticket.current.blocked || refreshing.current) { setError('Finish or retry the current action before leaving this tab.'); return; }
    setDialog(null);setRoute(next);setError('');
    const target=personaForRoute(next);if(activePersona.current!==target)await refresh(target);
  };
  const findMainPeer = async (alias:string) => {
    if(!backend||!matchesRoute(state,'chats')||!(/^[a-z][a-z0-9._]{2,23}$/i.test(alias)))return null;
    const {data,error}=await backend.rpc('lay_find_main_profile',{p_alias:alias.toLowerCase()});if(error)throw error;
    assertPublicPayload(data);
    if(!data||data.alias!==alias.toLowerCase()||!AVATARS.includes(data.avatar))return null;
    return {alias:data.alias as string,avatar:data.avatar as AvatarKind};
  };
  const report = (alias: string) => { setReportAlias(alias); setReason('Harassment'); setDialog('report'); setError(''); };
  const close = () => { if (!busy) { setDialog(null); setError(''); } };
  const profile = state && matchesRoute(state,route) ? state.spaces[persona].profile : undefined;
  return <SafeAreaView style={m.root} edges={['top', 'bottom']}><StatusBar style="dark" />
    <View pointerEvents={background ? 'none' : 'auto'} accessibilityElementsHidden={background} importantForAccessibility={background ? 'no-hide-descendants' : 'auto'} style={[m.frame, background && { opacity: 0 }]}>
      <ScreenGlow threads={route==='threads'}/>
      <View style={[m.header,{backgroundColor:'transparent'}]}><Pressable accessibilityRole="button" accessibilityLabel="Lay home" onPress={() => void navigate('map')}><Text style={m.logo}>lay</Text></Pressable><View style={{ flex: 1 }} /><Text style={ui.caption}>{route==='threads'?'THREADS':'YOUR MAIN SPACE'}</Text>{profile&&<Pressable accessibilityRole="button" accessibilityLabel="Open main account" onPress={()=>void navigate('profile')}><Avatar kind={profile.avatar} size={34}/></Pressable>}<IconButton name="shield-checkmark-outline" label="Privacy and safety" onPress={() => { setError(''); setDialog('privacy'); }} /></View>
      <ScrollView key={persona + route} keyboardShouldPersistTaps="handled" contentContainerStyle={m.content} refreshControl={<RefreshControl refreshing={loading && !!state} onRefresh={() => void refresh()} tintColor={c.purple} />}>
        <View style={m.between}><Text style={ui.caption}>{route === 'threads' ? 'CONVERSATIONS' : route === 'chats' ? 'MESSAGES' : route === 'profile' ? 'YOUR ACCOUNT' : 'YOUR MAP'}</Text><IconButton name="refresh-outline" label="Refresh saved data" onPress={() => void refresh()} /></View>
        {!!error && <View style={m.softNotice}><Text accessibilityRole="alert" style={m.errorText}>{error}</Text></View>}
        {!state || !matchesRoute(state,route) ? <View style={[m.card,m.purpleCard,{minHeight:230,justifyContent:'center',alignItems:'center'}]}>{loading ? <><ActivityIndicator color={c.purple} accessibilityLabel="Opening your space" /><Text style={m.sectionTitle}>{route==='threads'?'Opening Threads…':route==='chats'?'Opening messages…':route==='profile'?'Opening your account…':'Opening your map…'}</Text></> : <><Text style={m.sectionTitle}>This space couldn’t load.</Text><Button label="Try again" onPress={() => void refresh()} secondary /></>}</View> : (state.identityVersion??0)<3 ? <View style={m.card}><Text style={m.sectionTitle}>Your new spaces are being prepared.</Text><Text style={ui.body}>The account update is required before separated main and Threads conversations can open.</Text><Button label="Refresh account setup" onPress={()=>void refresh()}/></View> : <>
          {route === 'map' && <><PeopleHero/><NearbyMap avatar={state.spaces.public.profile.avatar} reduced={reduced} offerOnOpen={!locationOffered.current} onOfferShown={()=>{locationOffered.current=true;}} /><SampleTasteDiscovery reduced={reduced}/><View style={[m.card, m.purpleCard]}><Icon name="people-outline" size={28} color={c.purple} /><Text style={m.sectionTitle}>A shared interest. A real connection.</Text><Text style={ui.body}>A song, a film, a wild opinion or an ordinary day. Start with something in common.</Text><Text style={ui.small}>{NEARBY_BETA_ENABLED?'Nearby sharing needs a separate choice above. Listening status and taste scores are not live yet.':'Nearby people and listening status aren’t live yet. Optional location only centres your map—it does not discover people.'}</Text><Button label="Find a conversation" icon="arrow-forward-outline" onPress={() => void navigate('threads')} /></View></>}
          {route === 'threads' && <ThreadSpace state={state} perform={perform} reduced={reduced} onReport={report} onRefresh={()=>void refresh()} busy={busy||loading}/>}
          {route === 'chats' && <LiveChats context="main" state={state} perform={perform} busy={busy || loading} reduced={reduced} onReport={report} initialAlias={null} onOpened={()=>{}} onExplore={()=>void navigate('map')} findPeer={findMainPeer}/>}
          {route === 'profile' && <LiveProfile state={state} perform={perform} busy={busy || loading} reduced={reduced} reducedPreference={preferences.reducedMotion} setReduced={setReduced} session={session} signOut={signOut} onPrivacy={() => setDialog('privacy')} />}
        </>}
      </ScrollView>
      <View accessibilityRole="tablist" style={m.nav}>{ROUTES.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.label} disabled={busy||loading} accessibilityState={{ selected: route === item.key, disabled: busy||loading }} aria-selected={route === item.key} onPress={() => void navigate(item.key)} style={[m.tab, route === item.key && { backgroundColor: c.lilac }]}><Icon name={item.icon} size={22} color={route === item.key ? c.purple : c.muted} /><Text style={[m.tabText, route === item.key && { color: c.plum }]}>{item.label}</Text></Pressable>)}</View>
      <ThreadsCloudTransition active={route==='threads'} reduced={reduced}/>
    </View>
    {background && <View style={{ position: 'absolute', inset: 0, backgroundColor: c.canvas, justifyContent: 'center', alignItems: 'center' }}><Text style={m.logo}>lay</Text><Text style={ui.small}>Your space stays yours.</Text></View>}
    {dialog && !background && <Sheet title={dialog === 'report' ? 'Make this a safer space' : 'Your boundaries'} onClose={close} reduced={reduced}>
      {dialog === 'privacy' && <><Pill>HIDDEN BY DEFAULT</Pill><Text style={ui.h3}>Area visibility · optional</Text><Text style={ui.body}>Optional location centres your map on a coarse area while that screen is open. Precise fixes never leave the location adapter or get stored. Leaving the map, changing personas or hiding lay stops updates and clears the area. MapTiler sees requests for the approximate area and your network address—not your account or persona. {NEARBY_BETA_ENABLED?'Only a second, explicit choice on Home shares a much broader area; it expires after two minutes and never includes Threads identity.':'Nearby sharing remains off.'}</Text><Text style={ui.h3}>Listening visibility · off</Text><Text style={ui.body}>Spotify isn’t connected. No playback history is collected or published.</Text><Text style={ui.h3}>One account. Separate spaces.</Text><Text style={ui.body}>Home, Chats and Account use your main profile. Threads uses a stable assigned username/avatar and its own inbox. Other people never receive your account email or an explicit link between those identities. Private backend ownership connects both to your login for authorization and abuse controls; blocks apply across both. Self-disclosed details can still identify you.</Text><Text style={ui.small}>Chats are access-controlled, not end-to-end encrypted. Reports are stored privately for manual review; this beta has no staffed response-time guarantee. Do not use it for emergencies.</Text><Button label="Done" onPress={close} /></>}
      {dialog === 'report' && <><Text style={ui.body}>Report {reportAlias} and block the account across both of your personas. A private report is stored for review; no response time is guaranteed.</Text><View style={m.chips}>{REPORT_REASONS.map(value => <Chip key={value} label={value} selected={reason === value} onPress={() => setReason(value)} />)}</View><Button label="Submit report and block" disabled={busy} onPress={async () => { const e = await perform({ type: 'report', alias: reportAlias, reason }); if (!e) setDialog(null); }} /></>}
      {!!error && <Text style={m.errorText} accessibilityRole="alert">{error}</Text>}
    </Sheet>}
  </SafeAreaView>;
}

function LiveProfile({ state, perform, busy, reduced, reducedPreference, setReduced, session, signOut, onPrivacy }: PanelProps & { reducedPreference:boolean; setReduced:(value:boolean)=>Promise<void>; session: Session; signOut: () => Promise<void>; onPrivacy: () => void }) {
  const space = state.spaces[state.active];
  const [dialog, setDialog] = useState<'edit' | 'export' | 'delete' | 'settings' | null>(null);
  const [alias, setAlias] = useState(space.profile.alias); const [bio, setBio] = useState(space.profile.bio); const [avatar, setAvatar] = useState<AvatarKind>(space.profile.avatar);
  const [error, setError] = useState(''); const [working, setWorking] = useState(false); const [exported, setExported] = useState('');
  const [exportPersona, setExportPersona] = useState<Persona>('public');
  const [password, setPassword] = useState(''); const [confirmation, setConfirmation] = useState('');
  const [resetting, setResetting] = useState(false); const [resetNotice, setResetNotice] = useState('');
  const lock = useRef(false);
  const close = () => { if (!working && !busy) { setDialog(null); setPassword(''); setConfirmation(''); setExported(''); setError(''); } };
  const exportData = async (selected: Persona) => {
    if (!backend || lock.current) return; lock.current = true; setWorking(true); setError(''); setExported(''); setExportPersona(selected); setDialog('export');
    try { const { data, error } = await backend.rpc('lay_export', { p_persona: selected }); if (error) throw error; setExported(JSON.stringify(data, null, 2)); }
    catch (e) { setError(safeServiceError(e)); } finally { setWorking(false); lock.current = false; }
  };
  const deleteAccount = async () => {
    if (!backend || lock.current || confirmation !== 'DELETE' || !session.user.email) return;
    lock.current = true; setWorking(true); setError('');
    try {
      const login = await backend.auth.signInWithPassword({ email: session.user.email, password }); setPassword('');
      if (login.error) throw login.error;
      const result = await backend.rpc('lay_delete_account'); if (result.error) throw result.error;
      await backend.auth.signOut({ scope: 'local' });
    } catch (e) { setPassword(''); setError(safeServiceError(e)); }
    finally { lock.current = false; setWorking(false); }
  };
  const resetPassword = async () => {
    if (!backend || !session.user.email || resetting) return;
    setResetting(true); setResetNotice('');
    try {
      const redirectTo = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin + '/' : 'lay-dev://auth';
      const { error } = await backend.auth.resetPasswordForEmail(session.user.email, { redirectTo });
      if (error) throw error;
      setResetNotice('If email delivery is available, a password-reset link will arrive. Development email may be restricted.');
    } catch (e) { setResetNotice(safeServiceError(e)); }
    finally { setResetting(false); }
  };
  return <><Text style={m.eyebrow}>YOUR MAIN ACCOUNT</Text><View style={[m.card, m.purpleCard, { alignItems: 'center' }]}><Avatar kind={space.profile.avatar} size={80} /><Text style={[m.headline, { textAlign: 'center' }]}>{space.profile.alias}</Text><View style={{ alignSelf: 'center' }}><Pill>MAIN PROFILE</Pill></View><Text style={[ui.body, { textAlign: 'center' }]}>{space.profile.bio || 'A little more you.'}</Text><Button label="Edit this profile" secondary disabled={busy} onPress={() => { setAlias(space.profile.alias); setBio(space.profile.bio); setAvatar(space.profile.avatar); setError(''); setDialog('edit'); }} /></View>
    <Button label="Settings" icon="settings-outline" secondary onPress={() => setDialog('settings')} />
    <MatchCardEntry reduced={reduced} />
    <AniListPanel reduced={reduced} />
    <View style={m.card}><Text style={m.sectionTitle}>One account. Separate spaces.</Text><Text style={ui.body}>Home, Chats and Account use your main profile. Threads has a separate, stable username and avatar with its own inbox. New members can choose from original names before participating. Avoid self-identifying details there if you want to keep the two identities unlinked to other people.</Text><Button label="Privacy and service details" secondary onPress={onPrivacy} /><Text style={ui.small}>Spotify, nearby people, automatic matching, push notifications and synced playback are not connected. Your connected AniList dashboard is owner-only; pair comparisons are not live yet.</Text></View>
    {(state.blocked.length > 0 || space.muted.length > 0) && <View style={m.card}><Text style={m.sectionTitle}>Your boundaries</Text>{state.blocked.map(value => <Button key={'block-' + value} label={'Unblock ' + value} disabled={busy} secondary onPress={() => void perform({ type: 'unblock', alias: value })} />)}{space.muted.map(value => <Button key={'mute-' + value} label={'Unmute ' + value} disabled={busy} secondary onPress={() => void perform({ type: 'unmute', alias: value })} />)}</View>}
<Button label="Export my main profile content" secondary disabled={busy} onPress={() => void exportData('public')} /><Button label="Export my Threads content" secondary disabled={busy} onPress={() => void exportData('anonymous')} /><Button label="Log out" icon="log-out-outline" secondary disabled={busy} onPress={() => void signOut()} /><Button label="Delete my Lay account" secondary disabled={busy} onPress={() => { setError(''); setDialog('delete'); }} />
    {dialog === 'settings' && <Modal visible animationType={reduced ? 'none' : 'slide'} onRequestClose={close}><SafeAreaView style={m.root} edges={['top','bottom']}><View style={m.frame}>
      <View style={m.header}><IconButton name="arrow-back" label="Back to Account" onPress={close} /><View style={{ flex: 1 }}><Text style={m.sectionTitle}>Settings</Text><Text style={ui.caption}>YOUR ACCOUNT · YOUR BOUNDARIES</Text></View><Avatar kind={space.profile.avatar} size={38} /></View>
      <ScrollView contentContainerStyle={[m.content, { paddingTop: 12, paddingBottom: 36 }]} keyboardShouldPersistTaps="handled">
        <View style={[m.card, m.purpleCard]}><View style={m.row}><Icon name="person-circle-outline" color={c.purple} size={25} /><Text style={m.sectionTitle}>Profile & identity</Text></View><Text style={ui.body}>{space.profile.alias} · main profile</Text><Text style={ui.small}>Your Threads identity stays separate and stable across its posts and inbox. It cannot be edited from your main profile.</Text><Button label="Edit main profile & avatar" secondary onPress={() => { setAlias(space.profile.alias); setBio(space.profile.bio); setAvatar(space.profile.avatar); setDialog('edit'); }} /></View>
        <View style={m.card}><View style={m.row}><Icon name="shield-checkmark-outline" color={c.purple} size={24} /><Text style={m.sectionTitle}>Privacy & safety</Text></View><Text style={ui.body}>Nearby sharing and listening visibility are off. Your optional map avatar is local to your phone and disappears when you leave Home or it expires.</Text><Button label="Review privacy details" secondary onPress={() => { setDialog(null); setTimeout(onPrivacy, 0); }} /><Button label="Open device location permissions" secondary onPress={() => { void Linking.openSettings().catch(() => setResetNotice('Could not open device settings.')); }} /><Text style={ui.h3}>Blocked accounts</Text>{state.blocked.length ? state.blocked.map(value => <Button key={value} label={'Unblock ' + value} secondary disabled={busy} onPress={() => { void perform({ type: 'unblock', alias: value }).then(message => { if (message) setResetNotice(message); }); }} />) : <Text style={ui.small}>No accounts blocked.</Text>}</View>
        <View style={m.card}><View style={m.row}><Icon name="color-palette-outline" color={c.purple} size={24} /><Text style={m.sectionTitle}>Appearance & media</Text></View><View style={m.between}><View style={{flex:1}}><Text style={ui.h3}>Use less motion</Text><Text style={ui.small}>Saved on this device. Your system Reduce Motion setting always takes priority.</Text></View><Switch accessibilityLabel="Use less motion" value={reducedPreference} onValueChange={value=>void setReduced(value)} trackColor={{false:c.border,true:c.purple}} /></View><Text style={ui.small}>Lay’s lilac palette is the current theme. Illustrated avatars are available in Profile; photo uploads are not enabled, so there are no upload settings yet.</Text></View>
        <View style={m.card}><View style={m.row}><Icon name="notifications-outline" color={c.purple} size={24} /><Text style={m.sectionTitle}>Notifications</Text></View><Text style={ui.body}>Push notifications are not connected. lay does not send message alerts or request notification permission in this build.</Text></View>
        <View style={m.card}><View style={m.row}><Icon name="link-outline" color={c.purple} size={24} /><Text style={m.sectionTitle}>Connected services</Text></View><Text style={ui.body}>Manage your AniList connection from the Account section. Spotify is not connected yet; no music history is imported.</Text><Button label="Back to Account services" secondary onPress={close} /></View>
        <View style={m.card}><View style={m.row}><Icon name="lock-closed-outline" color={c.purple} size={24} /><Text style={m.sectionTitle}>Security & sign-in</Text></View><Text style={ui.small}>Password reset goes to your signed-in email. Never share the link or password with anyone.</Text><Button label={resetting ? 'Requesting reset…' : 'Email me a password-reset link'} secondary disabled={resetting || !session.user.email} onPress={() => void resetPassword()} /><Button label="Log out on this device" secondary disabled={busy} onPress={() => { setDialog(null); void signOut(); }} /></View>
        <View style={m.card}><View style={m.row}><Icon name="download-outline" color={c.purple} size={24} /><Text style={m.sectionTitle}>Your data</Text></View><Text style={ui.body}>Export each identity’s content separately. Exports are private and do not include the other identity’s messages.</Text><Button label="Export main profile content" secondary disabled={busy} onPress={() => void exportData('public')} /><Button label="Export Threads content" secondary disabled={busy} onPress={() => void exportData('anonymous')} /><Button label="Delete my Lay account" secondary disabled={busy} onPress={() => setDialog('delete')} /></View>
        {!!resetNotice && <Text accessibilityLiveRegion="polite" style={ui.small}>{resetNotice}</Text>}
      </ScrollView>
    </View></SafeAreaView></Modal>}
    {dialog && dialog !== 'settings' && <Sheet title={dialog === 'edit' ? 'Make it feel like you' : dialog === 'export' ? 'Your persona’s content' : 'Permanently delete your account?'} onClose={close} reduced={reduced}>
      {dialog === 'edit' && <><Field label="Alias" value={alias} onChange={setAlias} maxLength={24} /><Text style={ui.caption}>3–24 lowercase letters, numbers, dots or underscores; start with a letter. Aliases persist across communities in this beta.</Text><Field label="A little about you" value={bio} onChange={setBio} maxLength={160} multiline /><AvatarPicker value={avatar} onChange={setAvatar} expanded={(state.catalogVersion ?? 0) >= 2} /><Button label="Save profile" disabled={busy || !alias.trim()} onPress={async () => { const e = await perform({ type: 'profile', alias, bio, avatar }); setError(e ?? ''); if (!e) setDialog(null); }} /></>}
      {dialog === 'export' && <><Text style={ui.body}>Your {exportPersona === 'public' ? 'main profile' : 'Threads identity'} only: profile, posts, replies and your own message bodies. It excludes the other identity and other people’s messages. Keep this export private.</Text>{working ? <ActivityIndicator accessibilityLabel="Preparing export" color={c.purple} /> : <Text selectable style={ui.small}>{exported}</Text>}{!!exported && <Button label={Platform.OS === 'web' ? 'Download content export' : 'Share content export'} onPress={async () => { try { if (Platform.OS === 'web') { const url = URL.createObjectURL(new Blob([exported], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'lay-' + exportPersona + '-content.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } else await Share.share({ message: exported, title: 'Lay persona content' }); } catch { setError('Could not open export. You can select and copy the text.'); } }} />}</>}
      {dialog === 'delete' && <><Text style={ui.body}>This permanently removes your login, BOTH personas, their posts, replies, saves and conversations from the live database. It cannot be undone. Reports can remain without your account link; provider backups follow their own retention.</Text><Text style={ui.small}>Re-enter your Lay password, then type DELETE. This does not delete your Spotify account.</Text><TextInput accessibilityLabel="Lay password to confirm deletion" secureTextEntry autoCapitalize="none" autoCorrect={false} value={password} onChangeText={setPassword} style={m.input} maxLength={128} /><Field label="Type DELETE" value={confirmation} onChange={setConfirmation} maxLength={6} /><Button label={working ? 'Deleting…' : 'Permanently delete both personas and account'} disabled={working || confirmation !== 'DELETE' || !password} onPress={() => void deleteAccount()} /><Button label="Keep my account" secondary disabled={working} onPress={close} /></>}
      {!!error && <Text accessibilityRole="alert" style={m.errorText}>{error}</Text>}
    </Sheet>}
  </>;
}
