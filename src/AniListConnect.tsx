import React,{useEffect,useRef,useState} from 'react';
import {Linking,Platform,Text} from 'react-native';
import {Button,Pill,ui} from './components';
import {Sheet,m} from './mobile';
import {aniListConnection} from './anilistConnection';
export function AniListConnect({reduced,onClose,onConnected,initiallyConnected=false}:{reduced:boolean;onClose:()=>void;onConnected?:()=>void;initiallyConnected?:boolean}){
 const [busy,setBusy]=useState(false),[connected,setConnected]=useState(initiallyConnected),[url,setUrl]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(Platform.OS==='web')return;const sub=Linking.addEventListener('url',({url:link})=>{if(link==='lay-dev://anilist-return')setNotice('Back in lay. Tap Finish connection below.');});return()=>sub.remove();},[]);
 const run=async(action:'status'|'start'|'finish'|'disconnect')=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');
  try{const result=await aniListConnection(action);if(!alive.current)return;
   if(action==='start'){setUrl(result.authorizationUrl);setNotice('Your secure link is ready. Continue on AniList below.');}
   else{setConnected(result.connected);if(result.connected){setUrl('');setNotice('AniList is connected privately to your Lay account.');onConnected?.();}else if(result.pending)setNotice('Authorize on AniList first, then return here and finish.');else if(action==='disconnect')setNotice('Lay’s stored token is removed. Revoke Lay in AniList settings too to invalidate the provider token.');}
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Could not finish connection.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 };
 const open=()=>{if(!url)return;try{if(Platform.OS==='web'){const opened=window.open(url,'_blank','noopener,noreferrer');setNotice('Approve on AniList, then return to this original Lay tab and tap Finish connection. If no tab opened, allow this requested popup.');void opened;}else void Linking.openURL(url).catch(()=>setError('Could not open AniList. Try again.'));}catch{setError('Could not open AniList. Try again.');}};
 return <Sheet title="Connect AniList" reduced={reduced} onClose={onClose}>
  <Pill>{connected?'CONNECTED · PRIVATE':'YOUR ACCOUNT, YOUR STORIES'}</Pill><Text style={ui.body}>Sign in on AniList’s own page. No usernames or provider passwords need to be entered in Lay.</Text>
  <Text style={ui.small}>AniList grants broad account access without read-only scopes. Lay uses read queries only, discards private/adult entries, and keeps the token encrypted on its server. It can last one year. Nothing is published to your main profile, Threads identity or sharing cards.</Text>
  <Text style={ui.caption}>The secure handoff lasts ten minutes and requires this same lay session. On mobile, use Return to lay after authorizing, then finish below. This sheet stays open when you return. An app restart still needs a new handoff.</Text>
  <Button label={busy?'One moment…':connected?'Reconnect AniList':'Prepare secure AniList login'} disabled={busy} onPress={()=>void run('start')}/>
  {!!url&&<Button label="Continue on AniList" disabled={busy} onPress={open}/>}
  <Button label="Finish connection" secondary disabled={busy} onPress={()=>void run('finish')}/>
  <Button label="Check connection" secondary disabled={busy} onPress={()=>void run('status')}/>
  {connected&&<Text style={ui.caption}>If an older browser callback says “authorization unavailable or expired,” close that tab. OAuth links work only once; the connected status here comes from your Lay account.</Text>}
  {connected&&<Button label="Disconnect AniList" secondary disabled={busy} onPress={()=>void run('disconnect')}/>}
  {!!error&&<Text style={m.errorText} accessibilityRole="alert">{error}</Text>}{!!notice&&<Text style={ui.small} accessibilityLiveRegion="polite">{notice}</Text>}
 </Sheet>;
}
