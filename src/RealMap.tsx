import React, { useEffect, useRef, useState } from 'react';
import { Map, Camera, Marker, LogManager, TransformRequestManager, type CameraRef } from '@maplibre/maplibre-react-native';
import { MapFrame, type MapStatus } from './MapFrame';
import { MAP_CAMERA, MAP_MAX_ZOOM, MAP_USER_AGENT, mapStyleURL } from './runtimeConfig';
import type { CoarseArea } from './nearbyLocation';
import type { AvatarKind } from './catalog';
import { SelfAreaBadge, usePrivateAreaCenter } from './SelfAreaBadge';
import { NearbyAvatarBadge } from './NearbyAvatarBadge';
import type { NearbyPerson } from './nearbyDiscovery';

type NearbySlot = { person: NearbyPerson; center: [number, number] };

// Only a coarse cell-derived camera and private self badge. Never enable the OS user-location layer.
const style = mapStyleURL(process.env.EXPO_PUBLIC_MAPTILER_STYLE_ID, process.env.EXPO_PUBLIC_MAPTILER_NATIVE_KEY);
export function RealMap({ area = null, avatar, expanded = false, nearby = [], onNearbyPress = () => {} }: { area?: CoarseArea | null; avatar?: AvatarKind; expanded?: boolean; nearby?: NearbySlot[]; onNearbyPress?: (person: NearbyPerson) => void }) {
  const center = usePrivateAreaCenter(area);
  const camera = useRef<CameraRef>(null);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<MapStatus>(style ? 'loading' : 'unconfigured');
  useEffect(() => {
    LogManager.onLog(() => true); // Provider failures can include credential-bearing URLs.
    try { TransformRequestManager.addHeader({ id: 'lay-map-agent', match: '^https://api\\.maptiler\\.com/', name: 'User-Agent', value: MAP_USER_AGENT }); setReady(true); }
    catch { setStatus('error'); }
  }, []);
  useEffect(() => { if (!style) return; setStatus('loading'); const timer = setTimeout(() => setStatus(s => s === 'loading' ? 'error' : s), 20_000); return () => clearTimeout(timer); }, [attempt]);
  useEffect(() => { if (center && status === 'ready') camera.current?.easeTo({ center, zoom: 11, duration: 350 }); }, [area?.cell, status]);
  return <MapFrame expanded={expanded} status={status} retry={() => setAttempt(a => a + 1)}>{style && ready && <Map key={attempt} style={{ flex: 1 }} mapStyle={style} touchRotate={false} touchPitch={false} attribution logo={false} onDidFinishLoadingMap={() => setStatus('ready')} onDidFailLoadingMap={() => setStatus('error')}>
    <Camera ref={camera} initialViewState={center ? { ...MAP_CAMERA, center, zoom: 11 } : MAP_CAMERA} minZoom={3} maxZoom={MAP_MAX_ZOOM} />
    {center && avatar && <Marker id="private-self-area" lngLat={center} anchor="center" offset={[0, 16]}><SelfAreaBadge avatar={avatar} /></Marker>}
    {nearby.map(slot=><Marker key={slot.person.alias} id={'broad-area-'+slot.person.alias} lngLat={slot.center} anchor="center" offset={[0, 12]}><NearbyAvatarBadge person={slot.person} onPress={()=>onNearbyPress(slot.person)} /></Marker>)}
  </Map>}</MapFrame>;
}
