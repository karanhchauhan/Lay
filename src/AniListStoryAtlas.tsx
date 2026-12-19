import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Modal,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Button,Icon,IconButton,Pill,ui} from './components';
import {Chip,m,c} from './mobile';
import {AniListConnectionError,aniListConnection} from './anilistConnection';
import type {ConnectedAnimeSnapshot} from './connectedAnimeData';
import {storyDashboardPreview} from './storyDashboardModel';
import {StoryDashboardView} from './StoryDashboardView';
export function AniListStoryAtlas({reduced,onClose}:{reduced:boolean;onClose:()=>void}){
 const [sample,setSample]=useState(false),[kind,setKind]=useState<'ANIME'|'MANGA'>('ANIME'),[snapshot,setSnapshot]=useState<ConnectedAnimeSnapshot|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[cooldown,setCooldown]=useState(0),[now,setNow]=useState(Date.now),[details,setDetails]=useState(false);
 const request=useRef<AbortController|null>(null),version=useRef(0),alive=useRef(true);
 const clear=()=>{version.current++;request.current?.abort();request.current=null;setSnapshot(null);setError('');setBusy(false);};
 const close=()=>{clear();onClose();};
 useEffect(()=>{alive.current=true;const timer=setInterval(()=>setNow(Date.now()),1000);const app=AppState.addEventListener('change',v=>{if(v!=='active')close();});const hide=()=>{if(document.visibilityState!=='visible')close();};if(Platform.OS==='web')document.addEventListener('visibilitychange',hide);return()=>{alive.current=false;version.current++;request.current?.abort();clearInterval(timer);app.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',hide);};},[]);
 useEffect(()=>{if(snapshot&&snapshot.expiresAt<=now){clear();setError('This snapshot expired. Read your connected list again.');}},[snapshot,now]);
 const load=async()=>{
  if(request.current||now<cooldown)return;const controller=new AbortController(),current=++version.current;request.current=controller;setBusy(true);setError('');setSnapshot(null);
  try{const value:ConnectedAnimeSnapshot=await aniListConnection('dashboard',controller.signal);if(alive.current&&current===version.current)setSnapshot(value);}
  catch(e){if(alive.current&&current===version.current&&!controller.signal.aborted){setError(e instanceof Error?e.message:'Could not load your stories.');if(e instanceof AniListConnectionError&&e.retryAt)setCooldown(e.retryAt);}}
  finally{if(alive.current&&current===version.current){request.current=null;setBusy(false);}}
 };
 const current=snapshot&&snapshot.expiresAt>now?snapshot:null,rows=sample?storyDashboardPreview():current?.rows??[],row=rows.find(r=>r.kind===kind);
 return <Modal visible animationType={reduced?'none':'slide'} onRequestClose={close}><SafeAreaView style={m.root} edges={['top','bottom']}><View style={m.frame} accessibilityViewIsModal role="dialog" aria-label="Story atlas" aria-modal>
  <View style={m.header}><IconButton name="arrow-back-outline" label="Close story dashboard" onPress={close}/><View style={{flex:1}}><Text style={m.eyebrow}>ANILIST · YOUR STORIES</Text><Text accessibilityRole="header" style={m.sectionTitle}>Story atlas</Text></View><Icon name="sparkles-outline" color={c.purple}/></View>
  <ScrollView contentContainerStyle={[m.content,{gap:16}]} showsVerticalScrollIndicator={false}>
   <View style={m.between}><Pill>{sample?'DESIGN PREVIEW · SAMPLE':'YOUR CONNECTED ACCOUNT'}</Pill><Pressable accessibilityRole="button" onPress={()=>{clear();setSample(!sample);}} style={m.textAction}><Text style={[ui.h3,{color:c.purple}]}>{sample?'My connected stories':'See design preview'}</Text></Pressable></View>
   {sample?<Text style={ui.small}>Fictional stats to try the design—not your AniList account.</Text>:<View style={m.card}><Text style={ui.h3}>Your stories. No username search.</Text><Text style={ui.small}>If Account says AniList is connected, tap below to read your own stories. An old browser authorization link cannot be reused.</Text><Text style={ui.caption}>Read-only public, non-adult entries · up to 100 per category · aggregate stats only · no publishing. Clears on close/background and expires after five minutes.</Text><Button label={busy?'Reading your stories…':now<cooldown?`Try again in ${Math.ceil((cooldown-now)/1000)}s`:'Read my AniList dashboard'} disabled={busy||now<cooldown} onPress={()=>void load()}/>{busy&&<><ActivityIndicator color={c.purple} accessibilityLabel="Loading your story dashboard"/><Button label="Cancel" secondary onPress={clear}/></>}{!!error&&<Text style={m.errorText} accessibilityRole="alert">{error}</Text>}</View>}
   <View style={m.chips}><Chip label="Anime" selected={kind==='ANIME'} onPress={()=>setKind('ANIME')}/><Chip label="Manga & more" selected={kind==='MANGA'} onPress={()=>setKind('MANGA')}/></View>
   {row?<StoryDashboardView row={row} sample={sample}/>:!busy&&<View style={m.empty}><Icon name="planet-outline" color={c.purple} size={34}/><Text style={m.sectionTitle}>Your universe is waiting.</Text><Text style={[ui.body,{textAlign:'center'}]}>Read your connected stories above, or explore the clearly labelled design preview.</Text></View>}
   {current&&<><Text style={ui.caption}>SOURCE: ANILIST · {current.rows.some(r=>r.partial)?'PARTIAL READ':'BOUNDED READ'} · NOT LIFETIME TOTALS</Text><Button label="Clear dashboard snapshot" secondary onPress={clear}/></>}
   <Pressable accessibilityRole="button" accessibilityState={{expanded:details}} onPress={()=>setDetails(!details)} style={[m.between,{paddingVertical:12}]}><Text style={[ui.h3,{color:c.purple}]}>What do these numbers mean?</Text><Icon name={details?'chevron-up':'chevron-down'} color={c.purple}/></Pressable>
   {details&&<View style={m.card}><Text style={ui.small}>Counts describe the safe loaded entries, not your whole account. Genres use started works rated 70/100 or higher. Your average rating needs five scored titles and is not a taste-quality or compatibility score.</Text><Text style={ui.small}>Watch hours estimate logged progress × known runtime. Reading hours, inferred rewatches and separate Webtoon counts are unavailable. Raw progress, notes, dates and provider identity stay out of this view; results do not feed cards, Threads or nearby discovery.</Text></View>}
  </ScrollView>
 </View></SafeAreaView></Modal>;
}
