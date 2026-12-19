import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Avatar, Button, Icon, ui } from './components';
import { backend } from './backend';
import { Chip, c, m, type ViewState } from './mobile';
import type { SocialState } from './social';
import type { LiveAction } from './liveCommands';
import { ThreadsScreen } from './ThreadsScreen';
import { LiveChats } from './LiveChats';
import { THREAD_THEMES, threadIdentityChoices, type ThreadTheme } from './threadsIdentity';
export function ThreadSpace({state,perform,busy=false,reduced,onReport,onRefresh,viewState='ready'}:{state:SocialState;perform:(action:LiveAction)=>Promise<string|undefined>;busy?:boolean;reduced:boolean;onReport:(alias:string)=>void;onRefresh:()=>void;viewState?:ViewState}) {
  const [section,setSection]=useState<'feed'|'inbox'>('feed'),[target,setTarget]=useState<string|null>(null);
  const [canChoose,setCanChoose]=useState(false),[theme,setTheme]=useState<ThreadTheme>('After hours'),[seed,setSeed]=useState(()=>randomUUID().replace(/-/g,'')),[choiceError,setChoiceError]=useState('');
  useEffect(()=>{let alive=true;if(backend)void backend.rpc('lay_thread_identity_status').then(({data,error})=>{if(alive&&!error)setCanChoose(data===true);},()=>{});return()=>{alive=false;};},[]);
  const profile=state.spaces.anonymous.profile, requests=state.spaces.anonymous.chats.filter(chat=>chat.status==='request'&&!state.blocked.includes(chat.alias)).length;
  if(state.active!=='anonymous')return null;
  const choices=threadIdentityChoices(theme,seed);
  return <View style={{gap:19}}>
    <View style={[m.row,{padding:14,borderRadius:24,backgroundColor:'#E9DCF5'}]}><Avatar kind={profile.avatar} size={38}/><View style={{flex:1}}><Text style={ui.caption}>YOUR THREADS IDENTITY</Text><Text style={ui.h3}>{profile.alias}</Text></View><Icon name="finger-print-outline" color={c.purple}/></View>
    {canChoose&&<View style={[m.card,m.purpleCard]}><Text style={m.sectionTitle}>Make this space yours.</Text><Text style={ui.body}>Choose a name before your first post or chat. These are original, mood-inspired names—not taken from Spotify, AniList or your main profile. Once chosen, this identity stays with every Thread and its inbox.</Text><View style={m.chips}>{THREAD_THEMES.map(value=><Chip key={value} label={value} selected={theme===value} onPress={()=>{setTheme(value);setSeed(randomUUID().replace(/-/g,''));setChoiceError('');}}/>)}</View>{choices.map(value=><Pressable key={value.alias} accessibilityRole="button" accessibilityLabel={'Choose Threads identity '+value.alias} disabled={busy} onPress={async()=>{const error=await perform({type:'choose-threads-identity',alias:value.alias,avatar:value.avatar});setChoiceError(error??'');if(!error)setCanChoose(false);}} style={[m.row,{minHeight:62,padding:10,borderRadius:16,backgroundColor:c.white}]}><Avatar kind={value.avatar} size={38}/><Text style={[ui.h3,{flex:1}]}>{value.alias}</Text><Icon name="arrow-forward" color={c.purple}/></Pressable>)}<Button label="Try three more names" secondary disabled={busy} onPress={()=>{setSeed(randomUUID().replace(/-/g,''));setChoiceError('');}}/>{!!choiceError&&<Text accessibilityRole="alert" style={m.errorText}>{choiceError}</Text>}</View>}
    <View style={m.between}><Pressable accessibilityRole="button" accessibilityState={{selected:section==='feed'}} accessibilityLabel="Browse Threads" onPress={()=>{if(!busy){setSection('feed');setTarget(null);}}} style={m.textAction}><Text style={[m.sectionTitle,{color:section==='feed'?c.plum:c.muted}]}>Threads</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Open Threads inbox'+(requests?', '+requests+' requests':'')} accessibilityState={{selected:section==='inbox'}} onPress={()=>{if(!busy)setSection('inbox');}} style={m.textAction}><Icon name="chatbubbles-outline" color={c.purple}/><Text style={[ui.h3,{color:c.purple}]}>Inbox{requests?' · '+requests:''}</Text></Pressable></View>
    {section==='feed'?<ThreadsScreen state={state} perform={perform} now={Date.now()} reduced={reduced} onReport={onReport} viewState={viewState} onRestore={onRefresh} busy={busy} onChat={alias=>{setTarget(alias);setSection('inbox');}}/>:<LiveChats context="threads" state={state} perform={perform} busy={busy} reduced={reduced} onReport={onReport} initialAlias={target} onOpened={()=>setTarget(null)} onExplore={()=>setSection('feed')} offline={viewState==='offline'}/>}
  </View>;
}
