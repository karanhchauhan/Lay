import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, IconButton, Pill, ui } from './components';
import { Sheet, c, m } from './mobile';
import { NearbySession, stopOnBackground, type LocationState } from './nearbyLocation';
import { locationDriver } from './locationDriver';
import { RealMap } from './RealMap';
import type { AvatarKind } from './catalog';
import { coarseArea } from './nearbyLocation';
import { nearbyDisplaySlots, publicAreaCell, type NearbyPerson } from './nearbyDiscovery';
import { NEARBY_BETA_ENABLED, leaveNearby, publishNearby, readNearby } from './nearbyPresenceClient';

const FICTIONAL_PEOPLE: NearbyPerson[] = [
  {alias:'sample.moss',avatar:'frog'},{alias:'sample.nova',avatar:'star'},{alias:'sample.mira',avatar:'bunny'},
  {alias:'sample.rue',avatar:'cat'},{alias:'sample.ember',avatar:'fox'},{alias:'sample.moon',avatar:'moon'},
  {alias:'sample.cloud',avatar:'cloud'},{alias:'sample.fern',avatar:'leaf'},{alias:'sample.sun',avatar:'sun'},
  {alias:'sample.bear',avatar:'bear'},{alias:'sample.dusk',avatar:'ghost'},{alias:'sample.panda',avatar:'panda'},
];

export function NearbyMap({ reduced, avatar, offerOnOpen = false, onOfferShown }: { reduced: boolean; avatar?: AvatarKind; offerOnOpen?: boolean; onOfferShown?: () => void }) {
  const [location, setLocation] = useState<LocationState>({ phase: 'off', area: null });
  const [consent, setConsent] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [foreground, setForeground] = useState(true);
  const [nearbyConsent,setNearbyConsent]=useState(false);
  const [sharing,setSharing]=useState(false);
  const [sharingBusy,setSharingBusy]=useState(false);
  const [nearbyPeople,setNearbyPeople]=useState<NearbyPerson[]>([]);
  const [nearbyExpiresAt,setNearbyExpiresAt]=useState(0);
  const [nearbyError,setNearbyError]=useState('');
  const [previewPeople,setPreviewPeople]=useState(false);
  const [selectedPerson,setSelectedPerson]=useState<NearbyPerson|null>(null);
  const sharingRef=useRef(false);
  const sharingGeneration=useRef(0);
  const sharedCellRef=useRef<string|null>(null);
  const locationRef=useRef<LocationState>({phase:'off',area:null});
  locationRef.current=location;
  const session = useRef<NearbySession | null>(null);
  const phase = useRef<LocationState['phase']>('off');
  const offered = useRef(false);
  useEffect(() => {
    let mounted = true;
    const tracker = new NearbySession(locationDriver, state => { phase.current = state.phase; if (mounted) setLocation(state); }, Date.now, () => AppState.currentState !== 'background');
    session.current = tracker;
    const withdraw=()=>{sharingGeneration.current++;sharedCellRef.current=null;setSharingBusy(false);if(sharingRef.current){sharingRef.current=false;void leaveNearby().catch(()=>{});setSharing(false);setNearbyPeople([]);}};
    const app = AppState.addEventListener('change', state => { setForeground(state === 'active'); if (state === 'background'){withdraw();if(stopOnBackground(phase.current))tracker.stop();} });
    const hide = () => { if (document.visibilityState !== 'visible'){withdraw();tracker.stop();} };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', hide);
    return () => { mounted = false; withdraw(); tracker.stop(); session.current = null; app.remove(); if (Platform.OS === 'web') document.removeEventListener('visibilitychange', hide); };
  }, []);
  useEffect(()=>{if(sharingRef.current&&publicAreaCell(location.area,Date.now())!==sharedCellRef.current){sharingGeneration.current++;sharedCellRef.current=null;sharingRef.current=false;setSharing(false);setSharingBusy(false);setNearbyPeople([]);void leaveNearby().catch(()=>{});}},[location.area?.cell]);
  useEffect(()=>{
    if(!sharing)return;
    const timer=setInterval(()=>{
      const cell=publicAreaCell(locationRef.current.area,Date.now());
      if(!cell||cell!==sharedCellRef.current){sharingGeneration.current++;sharedCellRef.current=null;sharingRef.current=false;setSharing(false);setNearbyPeople([]);void leaveNearby().catch(()=>{});return;}
      const version=sharingGeneration.current;
      void (async()=>{try{await publishNearby(cell);if(version!==sharingGeneration.current){await leaveNearby();return;}const snapshot=await readNearby(cell);if(version===sharingGeneration.current){setNearbyPeople(snapshot.people);setNearbyExpiresAt(snapshot.expiresAt);}else await leaveNearby();}catch{if(version===sharingGeneration.current){setNearbyError('Nearby sharing paused. Refresh your area to try again.');sharingGeneration.current++;sharingRef.current=false;setSharing(false);setSharingBusy(false);setNearbyPeople([]);void leaveNearby().catch(()=>{});}}})();
    },60_000);
    return()=>clearInterval(timer);
  },[sharing]);
  const startSharing=async()=>{
    setNearbyConsent(false);const cell=publicAreaCell(location.area,Date.now());if(!cell){setNearbyError('Refresh your area before sharing nearby.');return;}
    const version=++sharingGeneration.current;setSharingBusy(true);setNearbyError('');
    try{await publishNearby(cell);if(version!==sharingGeneration.current){await leaveNearby();return;}const snapshot=await readNearby(cell);if(version!==sharingGeneration.current){await leaveNearby();return;}sharedCellRef.current=cell;sharingRef.current=true;setSharing(true);setNearbyPeople(snapshot.people);setNearbyExpiresAt(snapshot.expiresAt);}catch{if(version===sharingGeneration.current){setNearbyError('Nearby sharing could not finish. Any accepted visibility expires within two minutes.');void leaveNearby().catch(()=>{});}}finally{if(version===sharingGeneration.current)setSharingBusy(false);}
  };
  const stopSharing=()=>{sharingGeneration.current++;sharedCellRef.current=null;sharingRef.current=false;setSharing(false);setSharingBusy(false);setNearbyPeople([]);void leaveNearby().catch(()=>{});};
  // The server bounds a whole snapshot by its earliest peer expiry, not our own.
  useEffect(()=>{
    if(!sharing||!nearbyExpiresAt)return;
    const timeout=setTimeout(()=>{setNearbyPeople([]);setSelectedPerson(null);},Math.max(0,nearbyExpiresAt-Date.now()));
    return()=>clearTimeout(timeout);
  },[sharing,nearbyExpiresAt]);
  const previewCell=publicAreaCell(location.area,Date.now())??publicAreaCell(coarseArea(19.076,72.877,100,Date.now(),Date.now()),Date.now());
  const nearby=useMemo(()=>previewPeople&&previewCell?nearbyDisplaySlots(previewCell,FICTIONAL_PEOPLE,Date.now()):sharing&&location.area&&nearbyPeople.length?nearbyDisplaySlots(publicAreaCell(location.area,Date.now())??'',nearbyPeople,Date.now()):[],[previewPeople,previewCell,sharing,location.area?.cell,nearbyPeople]);
  // Ask after sign-in, once per account session. Device permission still needs the user's Continue tap.
  useEffect(() => { if (offerOnOpen && !offered.current) { offered.current = true; setConsent(true); onOfferShown?.(); } }, [offerOnOpen, onOfferShown]);
  const active = ['requesting', 'locating', 'ready'].includes(location.phase);
  const message = location.phase === 'denied' ? 'Location wasn’t allowed. You can enable it in device or browser settings, then try again. Everything else still works.' : location.phase === 'precision-needed' ? 'Android allowed only Approximate location. To show your avatar in the right neighbourhood, allow Precise location for lay in Android settings. The app still never shares your exact position.' : location.phase === 'unavailable' ? 'Your device couldn’t provide a recent neighbourhood-level fix. On Android, turn on Location Accuracy and allow precise location for lay, then try again. The map still rounds any fix to your private area.' : location.phase === 'expired' ? 'Your approximate area expired. Refresh when you’re ready; we don’t keep a location history.' : location.phase === 'requesting' ? 'Waiting for location permission…' : location.phase === 'locating' ? 'Finding your approximate area…' : location.phase === 'ready' ? sharing ? 'Your private marker uses an area about 1 km across. Your separate broad-area sharing is on; other people never see this marker or a real pin.' : 'Using a neighbourhood area, about 1 km across—not an exact pin. Your avatar is visible only to you while this map is open.' : 'Find your corner of the world. Location is optional and starts off.';
  return <>
    <View style={m.between}><Pill>{location.area ? 'YOUR APPROXIMATE AREA' : 'MUMBAI · STARTING VIEW'}</Pill><Text style={ui.caption}>{location.area ? sharing?'BROAD AREA SHARING ON':'NOT SHARED WITH PEOPLE' : 'NOT YOUR LOCATION'}</Text></View>
    {!location.area && <View style={[m.softNotice, { flexWrap: 'wrap' }]}>
      {active ? <ActivityIndicator color={c.purple} accessibilityLabel="Finding your area" /> : <Icon name="navigate-outline" color={c.purple} size={19} />}
      <Text style={[ui.small, { flex: 1, minWidth: 180 }]}>{location.phase === 'requesting' ? 'Allow location to place your private avatar.' : location.phase === 'locating' ? 'Finding a fresh area for your avatar…' : location.phase === 'precision-needed' ? 'Precise permission is needed for an honest neighbourhood placement.' : location.phase === 'unavailable' ? 'No accurate fix yet. Check Location Accuracy, then retry.' : location.phase === 'expired' ? 'Your area expired; refresh it when you want.' : location.phase === 'denied' ? 'Location is off. Enable it if you want a private area avatar.' : 'Want to see your avatar on this map? Choose your private approximate area.'}</Text>
      {!active && <Button label={location.phase === 'off' ? 'Show my area' : 'Try again'} secondary onPress={() => setConsent(true)} />}
    </View>}
    {!expanded && <View><RealMap area={location.area} avatar={avatar} nearby={nearby} onNearbyPress={setSelectedPerson} /><Pressable accessibilityRole="button" accessibilityLabel="Open full-screen map" onPress={() => setExpanded(true)} style={[StyleSheet.absoluteFill, { bottom: 48 }]} /></View>}
    <Button label="Explore full-screen map" secondary icon="expand-outline" onPress={() => setExpanded(true)} />
    {previewPeople&&<Text style={[ui.caption,{color:c.purple}]}>FICTIONAL PEOPLE · DESIGN TEST · Avatars are scattered for layout, not their real positions.</Text>}
    {!!location.area && <Text style={ui.caption}>Your self marker marks the centre of your private area—not your address. {sharing?'Only you see this marker; nearby people see a separate illustrative main avatar in a much broader area.':'Nothing is shared with other people.'}</Text>}
    <View style={m.card}><View style={m.row}><Icon name="location-outline" color={c.purple} /><Text style={m.sectionTitle}>Nearby, on your terms.</Text></View><Text style={ui.body} accessibilityLiveRegion="polite">{message}</Text>
      {active ? <Button label="Turn location off" secondary onPress={() => session.current?.stop()} /> : <Button label={location.phase === 'off' ? 'Use my approximate location' : 'Try location again'} icon="locate-outline" onPress={() => setConsent(true)} />}
      {Platform.OS === 'android' && ['precision-needed', 'denied'].includes(location.phase) && <Button label="Open Android location settings" secondary onPress={() => { void Linking.openSettings().catch(() => {}); }} />}
      <Text style={ui.caption}>No background tracking. Leaving this map, switching personas or hiding Lay stops location and clears the area.</Text>
      {NEARBY_BETA_ENABLED&&<><Text style={ui.small}>Sharing is separate from seeing your own avatar. Other opted-in people appear only in groups of at least ten, with illustrative positions across a broad area.</Text>{sharing?<Button label="Stop sharing my broad area" secondary onPress={stopSharing}/>:<Button label="Share my broad area" disabled={!location.area||sharingBusy} onPress={()=>setNearbyConsent(true)}/>}<Text style={ui.caption}>{sharing?nearbyPeople.length?`${nearbyPeople.length} other opted-in people in your broad area. Positions are illustrative.`:'Sharing is on. Fewer than ten eligible people are here, so no profiles appear.':'Nearby sharing is off.'}</Text></>}
      {!!nearbyError&&<Text accessibilityRole="alert" style={m.errorText}>{nearbyError}</Text>}
      {__DEV__&&!NEARBY_BETA_ENABLED&&<Button label={previewPeople?'Hide fictional nearby layout':'Preview 12 fictional nearby avatars'} secondary onPress={()=>setPreviewPeople(!previewPeople)}/>}
    </View>
    {consent && <Sheet title="Your area. Not your address." reduced={reduced} onClose={() => setConsent(false)}><Text style={ui.body}>lay will ask your device for foreground location. Android may need precise permission to place your private avatar in the right neighbourhood. Any raw fix is immediately rounded on your device; it is never saved or sent to lay’s server.</Text><Text style={ui.body}>MapTiler receives tile requests for that approximate area and your network address. {NEARBY_BETA_ENABLED?'Your area stays private unless you later choose the separate broad-area sharing option.':'Your area is not shared with other people. Live nearby listeners will need a separate sharing choice when that feature is ready.'}</Text><Text style={ui.small}>Updates run only while this map is open. No background tracking, location history or automatic re-enabling.</Text><Button label="Continue to location permission" onPress={() => { setConsent(false); void session.current?.start(); }} /><Button label="Not now" secondary onPress={() => setConsent(false)} /></Sheet>}
    {nearbyConsent&&<Sheet title="Share only your broad area?" reduced={reduced} onClose={()=>setNearbyConsent(false)}><Text style={ui.body}>This separate opt-in would show your main avatar and username to other opted-in people only when at least ten eligible people share the same roughly 5 km area. Marker positions are scattered for design—they are not anyone’s actual position.</Text><Text style={ui.small}>No Threads identity, AniList username, exact position or listening history is shared. Your broad-area visibility expires after two minutes and stops when you leave Home or background lay. Other people may still recognise your main profile or infer a broad area.</Text><Button label="Share my broad area for this session" onPress={()=>void startSharing()}/><Button label="Not now" secondary onPress={()=>setNearbyConsent(false)}/></Sheet>}
    {selectedPerson&&<Sheet title={selectedPerson.alias} reduced={reduced} onClose={()=>setSelectedPerson(null)}><Text style={ui.body}>{previewPeople?'Fictional profile for layout testing. No real user or match score.':'Main-profile avatar in your broad area. This marker does not indicate their actual position.'}</Text><Text style={ui.small}>Taste matching is not live yet. Threads identities are never shown here.</Text><Button label="Close" secondary onPress={()=>setSelectedPerson(null)}/></Sheet>}
    {expanded && <Modal visible={foreground} animationType={reduced ? 'none' : 'slide'} onRequestClose={() => setExpanded(false)}><SafeAreaView style={{ flex: 1, backgroundColor: c.canvas }}><View style={[m.header, { justifyContent: 'space-between' }]}><View><Text style={m.sectionTitle}>Explore the map</Text><Text style={ui.caption}>{previewPeople?'FICTIONAL PEOPLE · DESIGN TEST':location.area ? 'YOUR PRIVATE APPROXIMATE AREA' : 'MUMBAI · STARTING VIEW'}</Text></View><IconButton name="close" label="Close full-screen map" onPress={() => setExpanded(false)} /></View><View style={{ flex: 1 }}><RealMap expanded area={location.area} avatar={avatar} nearby={nearby} onNearbyPress={person=>{setExpanded(false);setSelectedPerson(person);}} /></View><View style={{ padding: 12, gap: 8 }}><Text style={ui.caption}>{nearby.length?'Other avatars are arranged for layout, not actual positions.':location.area ? 'Only you can see your area avatar. Move and zoom freely.' : 'Move and zoom freely. Location is optional.'}</Text>{active ? <Button label="Turn location off" secondary onPress={() => session.current?.stop()} /> : <Button label="Use my approximate location" secondary onPress={() => { setExpanded(false); setConsent(true); }} />}</View></SafeAreaView></Modal>}
  </>;
}
