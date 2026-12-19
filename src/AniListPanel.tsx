import React,{useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import {Button,Icon,Pill,ui} from './components';
import {c,m} from './mobile';
import {AniListStoryAtlas} from './AniListStoryAtlas';
import {AniListConnect} from './AniListConnect';
import {aniListConnection} from './anilistConnection';
export function AniListPanel({reduced}:{reduced:boolean}){
 const [dashboard,setDashboard]=useState(false),[connect,setConnect]=useState(false);
 const [status,setStatus]=useState<'checking'|'connected'|'disconnected'|'unavailable'>('checking');
 const check=()=>{setStatus('checking');void aniListConnection('status').then(result=>setStatus(result.connected?'connected':'disconnected')).catch(()=>setStatus('unavailable'));};
 useEffect(()=>{let alive=true;void aniListConnection('status').then(result=>{if(alive)setStatus(result.connected?'connected':'disconnected');}).catch(()=>{if(alive)setStatus('unavailable');});return()=>{alive=false;};},[]);
 return <><View style={m.card}><View style={m.between}><Icon name="planet-outline" color={c.purple}/><Pill>{status==='connected'?'ANILIST CONNECTED':'ANIME + MANGA'}</Pill></View><Text style={m.sectionTitle}>Meet in another universe.</Text><Text style={ui.body}>{status==='connected'?'Your AniList stories are connected privately. Explore your anime and manga atlas.':'Your stories and genres, privately in one little atlas.'}</Text>{status==='unavailable'&&<Text accessibilityRole="alert" style={ui.small}>Couldn’t check your connection. You can retry below.</Text>}<Button label={status==='connected'?'Manage AniList connection':status==='checking'?'Checking AniList…':status==='unavailable'?'Check AniList connection':'Connect AniList'} disabled={status==='checking'} onPress={()=>{if(status==='unavailable')check();else setConnect(true);}}/><Button label="Open Story atlas" secondary onPress={()=>setDashboard(true)}/><Text style={ui.caption}>Pair comparison and real sharing are not activated here.</Text></View>{connect&&<AniListConnect reduced={reduced} initiallyConnected={status==='connected'} onConnected={()=>setStatus('connected')} onClose={()=>{setConnect(false);check();}}/>} {dashboard&&<AniListStoryAtlas reduced={reduced} onClose={()=>setDashboard(false)}/>}</>;
}
