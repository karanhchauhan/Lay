import React, { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MapFrame, type MapStatus } from './MapFrame';
import { MAP_CAMERA, MAP_MAX_ZOOM, mapStyleURL } from './runtimeConfig';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { CoarseArea } from './nearbyLocation';
import type { AvatarKind } from './catalog';
import { SelfAreaBadge, usePrivateAreaCenter } from './SelfAreaBadge';
import { NearbyAvatarBadge } from './NearbyAvatarBadge';
import type { NearbyPerson } from './nearbyDiscovery';

type NearbySlot = { person: NearbyPerson; center: [number, number] };

const style = mapStyleURL(process.env.EXPO_PUBLIC_MAPTILER_STYLE_ID, process.env.EXPO_PUBLIC_MAPTILER_WEB_KEY);
export function RealMap({ area = null, avatar, expanded = false, nearby = [], onNearbyPress = () => {} }: { area?: CoarseArea | null; avatar?: AvatarKind; expanded?: boolean; nearby?: NearbySlot[]; onNearbyPress?: (person: NearbyPerson) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const nearbyMarkers = useRef<{ marker: import('maplibre-gl').Marker; root: Root }[]>([]);
  const [status, setStatus] = useState<MapStatus>(style ? 'loading' : 'unconfigured');
  const [attempt, setAttempt] = useState(0);
  const center = usePrivateAreaCenter(area);
  const cell = center ? area?.cell : undefined;
  useEffect(() => {
    if (!style || !container.current) return;
    let alive = true; let map: import('maplibre-gl').Map | undefined;
    let marker: import('maplibre-gl').Marker | undefined, badgeRoot: Root | undefined;
    setStatus('loading');
    const timer = setTimeout(() => { if (alive) setStatus(s => s === 'loading' ? 'error' : s); }, 20_000);
    void import('maplibre-gl').then(({ Map, Marker, NavigationControl, setWorkerUrl, setWorkerCount }) => {
      if (!alive || !container.current) return;
      setWorkerUrl(window.location.origin + '/maplibre/maplibre-gl-worker.mjs');
      setWorkerCount(2);
      map = new Map({ container: container.current, style, ...MAP_CAMERA, ...(center ? { center, zoom: 11 } : {}), minZoom: 3, maxZoom: MAP_MAX_ZOOM, maxPitch: 0, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: false }, canvasContextAttributes: { preserveDrawingBuffer: false } });
      mapRef.current = map;
      if (center && avatar) {
        const element = document.createElement('div'); element.style.pointerEvents = 'none';
        badgeRoot = createRoot(element); badgeRoot.render(<SelfAreaBadge avatar={avatar} />);
        // Fixed coarse-cell centroid, never a raw OS fix or another person's position.
        marker = new Marker({ element, anchor: 'center', offset: [0, 16], draggable: false }).setLngLat(center).addTo(map);
      }
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      map.on('load', () => {
        if (!alive || !map) return;
        clearTimeout(timer); setStatus('ready');
      });
      // A single late glyph/tile failure must not permanently cover a usable map.
      map.on('error', () => { if (alive && !map?.isStyleLoaded()) setStatus('error'); });
      map.on('idle', () => { if (alive && map?.isStyleLoaded()) { clearTimeout(timer); setStatus('ready'); } });
      map.on('webglcontextlost', () => { if (alive) setStatus('error'); });
    }).catch(() => { if (alive) setStatus('error'); });
    return () => { alive = false; clearTimeout(timer); nearbyMarkers.current.forEach(item=>{item.marker.remove();item.root.unmount();}); nearbyMarkers.current=[]; mapRef.current=null; marker?.remove(); badgeRoot?.unmount(); map?.remove(); };
  }, [attempt, cell, avatar]);
  useEffect(() => {
    nearbyMarkers.current.forEach(item=>{item.marker.remove();item.root.unmount();}); nearbyMarkers.current=[];
    if (!mapRef.current || status!=='ready' || !nearby.length) return;
    let alive=true;
    void import('maplibre-gl').then(({Marker})=>{
      if (!alive || !mapRef.current) return;
      nearbyMarkers.current=nearby.map(slot=>{
        const element=document.createElement('div');element.style.cursor='pointer';
        const root=createRoot(element);root.render(<NearbyAvatarBadge person={slot.person} onPress={()=>onNearbyPress(slot.person)}/>);
        return {root,marker:new Marker({element,anchor:'center',offset:[0,12]}).setLngLat(slot.center).addTo(mapRef.current!)};
      });
    });
    return ()=>{alive=false;nearbyMarkers.current.forEach(item=>{item.marker.remove();item.root.unmount();});nearbyMarkers.current=[];};
  },[nearby,status,onNearbyPress]);
  return <MapFrame expanded={expanded} status={status} retry={() => setAttempt(a => a + 1)}><div ref={container} style={{ width: '100%', height: '100%' }} /></MapFrame>;
}
