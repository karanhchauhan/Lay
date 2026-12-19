import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';
import { backend } from './backend';
import { safeServiceError } from './runtimeConfig';
import { Avatar, Button, Icon, ui } from './components';
import { c, m } from './mobile';
import { LiveShell } from './LiveShell';
import { RealMap } from './RealMap';
import {clearAniListHandshake} from './anilistConnection';

export function CredentialField({ label, value, onChange, password = false, newPassword = false }: { label: string; value: string; onChange: (text: string) => void; password?: boolean; newPassword?: boolean }) {
  const [revealed,setRevealed]=useState(false);
  useEffect(()=>{setRevealed(false);},[label,newPassword,password]);
  useEffect(()=>{if(!value)setRevealed(false);},[value]);
  useEffect(()=>{
    const hide=()=>setRevealed(false),app=AppState.addEventListener('change',state=>{if(state!=='active')hide();});
    const visibility=()=>{if(document.visibilityState!=='visible')hide();};
    if(Platform.OS==='web')document.addEventListener('visibilitychange',visibility);
    return()=>{app.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',visibility);};
  },[]);
  return <View style={{gap:7}}><Text style={ui.h3}>{label}</Text><View>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} style={[m.input,password&&{paddingRight:58}]} secureTextEntry={password&&!revealed} autoCapitalize="none" autoCorrect={false} keyboardType={password?'default':'email-address'} autoComplete={password?newPassword?'new-password':'current-password':'email'} maxLength={password?128:254}/>
    {password&&<Pressable accessibilityRole="button" accessibilityLabel={revealed?'Hide password':'Show password'} accessibilityState={{selected:revealed}} onPress={()=>setRevealed(v=>!v)} style={({pressed})=>({position:'absolute',right:4,top:0,bottom:0,width:48,alignItems:'center',justifyContent:'center',opacity:pressed?.6:1})}><Icon name={revealed?'eye-off-outline':'eye-outline'} color={c.purple} size={23}/></Pressable>}
  </View></View>;
}
function redirectURL() { return Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin + '/' : 'lay-dev://auth'; }

export function AuthGate({ demo }: { demo: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'login' | 'signup' | 'reset' | 'update'>('login');
  const [guest, setGuest] = useState<'demo' | 'map' | null>(null);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false); const lock = useRef(false);
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const callbackCodes = useRef(new Set<string>());
  useEffect(() => {
    if (!backend) { setLoading(false); return; }
    const client = backend; let alive = true;
    const subscription = client.auth.onAuthStateChange((event, next) => {
      if (!alive) return;
      setSession(next); setLoading(false);
      if (event === 'PASSWORD_RECOVERY') setMode('update');
      if (event === 'SIGNED_OUT') { clearAniListHandshake();setMode('login'); setPassword(''); setGuest(null); }
    }).data.subscription;
    void client.auth.getSession().then(({ data, error }) => { if (alive) { setSession(data.session); setLoading(false); if (error) setError(safeServiceError(error)); } }).catch(() => { if (alive) { setLoading(false); setError('Could not restore your session. Please sign in again.'); } });
    const refresh = (active: boolean) => { if (active) client.auth.startAutoRefresh(); else client.auth.stopAutoRefresh(); };
    refresh(AppState.currentState === 'active' || Platform.OS === 'web');
    const app = AppState.addEventListener('change', state => refresh(state === 'active'));
    const visibility = () => refresh(document.visibilityState === 'visible');
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', visibility);
    const callback = async (value: string | null) => {
      if (!value) return;
      try {
        const url = new URL(value); const expected = new URL(redirectURL());
        if (url.protocol !== expected.protocol || url.host !== expected.host || url.pathname !== expected.pathname) return;
        const code = url.searchParams.get('code');
        if (url.searchParams.has('error') && alive) setError('That email link is unavailable or expired. Request a new one.');
        if (!code || callbackCodes.current.has(code)) return;
        callbackCodes.current.add(code);
        if (Platform.OS === 'web') window.history.replaceState(null, '', '/');
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error && alive) setError('That link expired or was opened on a different device. Request it again here, or sign in after confirming your email.');
      } catch { if (alive) setError('Could not finish email verification. Please try again.'); }
    };
    if (Platform.OS === 'web') void callback(window.location.href);
    else void Linking.getInitialURL().then(callback);
    const links = Linking.addEventListener('url', ({ url }) => { void callback(url); });
    return () => { alive = false; subscription.unsubscribe(); app.remove(); links.remove(); client.auth.stopAutoRefresh(); if (Platform.OS === 'web') document.removeEventListener('visibilitychange', visibility); };
  }, []);
  const changeMode = (next: typeof mode) => { if (lock.current) return; setMode(next); setPassword(''); setError(''); setNotice(''); };
  const submit = async () => {
    if (!backend || lock.current) return;
    if (mode !== 'update' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if ((mode === 'signup' || mode === 'update') && password.length < 12) { setError('Use at least 12 characters and a password you do not use elsewhere.'); return; }
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'reset') {
        const { error } = await backend.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectURL() }); if (error) throw error;
        setNotice('If an eligible account exists, a reset email will arrive. Open it on this device. Development email delivery is restricted to the Supabase team until custom email is configured.');
      } else if (mode === 'update') {
        const { error } = await backend.auth.updateUser({ password }); if (error) throw error;
        setPassword(''); setMode('login'); setNotice('Password updated.');
      } else if (mode === 'signup') {
        const { error } = await backend.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectURL() } }); if (error) throw error;
        setPassword(''); setMode('login'); setNotice('Check your inbox to confirm, then sign in. In this development project, email delivery is limited to the Supabase team until custom email is configured.');
      } else {
        const { error } = await backend.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error;
        setPassword('');
      }
    } catch (e) { setError(safeServiceError(e)); }
    finally { lock.current = false; setBusy(false); }
  };
  if (loading) return <View style={[m.root, m.empty]}><ActivityIndicator color={c.purple} accessibilityLabel="Restoring secure session" /></View>;
  if (session && mode !== 'update') return <LiveShell key={session.user.id} session={session} />;
  if (guest === 'demo') return <View style={m.root}><SafeAreaView edges={['top']} style={{ padding: 8, backgroundColor: c.lilac }}><Button label="Leave fictional demo · Sign in" secondary onPress={() => setGuest(null)} /></SafeAreaView>{demo}</View>;
  const title = mode === 'signup' ? 'A space for every side of you.' : mode === 'reset' ? 'Find your way back.' : mode === 'update' ? 'A fresh start.' : 'Find your people.\nBe all of you.';
  return <SafeAreaView style={m.root}><KeyboardAvoidingView style={m.frame} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[m.content, { paddingTop: 28, paddingBottom: 44, gap: 22 }]}>
    <View style={m.between}><Text style={[m.logo, { fontSize: 54, lineHeight: 65 }]}>lay</Text><Avatar size={58} /></View>
    {guest === 'map' ? <><Text style={m.headline}>A world, softly connected.</Text><Text style={ui.body}>Real geography, your lavender map. Mumbai is a demo starting view—not your location. Nearby people are not enabled yet.</Text><RealMap /><Button label="Back to sign in" onPress={() => setGuest(null)} /></> : <>
      <Text style={m.eyebrow}>A LITTLE ANONYMOUS. A LOT OF YOU.</Text><Text style={m.headline}>{title}</Text>
      <Text style={ui.body}>Your main profile for people and conversations. A separate Threads identity you can choose before joining in. One account brings you into lay.</Text>
      <View style={m.card}>
        {mode !== 'update' && <CredentialField label="Email" value={email} onChange={setEmail} />}
        {mode !== 'reset' && <CredentialField key={mode} label={mode === 'update' ? 'New password' : 'Password'} value={password} onChange={setPassword} password newPassword={mode === 'signup' || mode === 'update'} />}
        {!!error && <Text style={m.errorText} accessibilityRole="alert">{error}</Text>}{!!notice && <Text style={ui.small} accessibilityLiveRegion="polite">{notice}</Text>}
        <Button disabled={!backend || busy || (mode !== 'reset' && !password)} label={busy ? 'One moment…' : mode === 'signup' ? 'Create Lay account' : mode === 'reset' ? 'Send reset email' : mode === 'update' ? 'Save new password' : 'Sign in'} onPress={() => void submit()} />
        {!backend && <Text style={ui.small}>Login needs the public Supabase configuration. You can explore the fictional demo below.</Text>}
        {mode === 'login' ? <><Button label="New here? Create an account" secondary disabled={busy} onPress={() => changeMode('signup')} /><Button label="Forgot password?" secondary disabled={busy} onPress={() => changeMode('reset')} /></> : mode !== 'update' && <Button label="Back to sign in" secondary disabled={busy} onPress={() => changeMode('login')} />}
      </View>
<Text style={ui.caption}>EARLY ACCESS · YOUR PRIVACY, FIRST</Text><Text style={ui.small}>Location sharing is off. Optional foreground location centres an approximate area in your signed-in map. Spotify and nearby matching aren’t connected; optional AniList account connection is in Account. Messages are access-controlled, not end-to-end encrypted. Supabase stores account and social data; map requests go to MapTiler.</Text>
      <Button label="Explore the real map" secondary disabled={busy} onPress={() => { setPassword(''); setGuest('map'); }} /><Button label="Try the fictional demo" secondary disabled={busy} onPress={() => { setPassword(''); setGuest('demo'); }} />
    </>}
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
