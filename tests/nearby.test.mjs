import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { coarseArea, areaCenter, NearbySession, AREA_TTL, stopOnBackground } from '../src/nearbyLocation.ts';
import { assertPublicPayload } from '../src/domain.ts';
const now=1_800_000_000_000;
test('location: only a coarse cell leaves the adapter, never a raw fix',()=>{
 const a=coarseArea(19.076123,72.877456,100,now,now);
 assert.deepEqual(Object.keys(a).sort(),['cell','expiresAt','observedAt']);
 assertPublicPayload(a); assert.equal(a.expiresAt-now,AREA_TTL);
 const [x,y]=areaCenter(a); assert.notEqual(x,72.877456);assert.notEqual(y,19.076123);
 assert.equal(JSON.stringify(a).includes('19.076123'),false);
 assert.equal(a.cell,coarseArea(19.076124,72.877457,100,now,now).cell);
});
test('location: invalid, stale, inaccurate and polar fixes fail closed',()=>{
 for(const v of [[NaN,0,1,now],[91,0,1,now],[0,181,1,now],[85,0,1,now],[0,0,null,now],[0,0,-1,now],[0,0,6000,now],[0,0,1,now-61000],[0,0,1,now+31000]]) assert.equal(coarseArea(...v,now),null);
 assert.throws(()=>areaCenter({cell:'area1:1:2'}));assert.throws(()=>areaCenter({cell:'bad'}));
 for(const lat of [-80,-45,0,45,80]) { const [x,y]=areaCenter(coarseArea(lat,179.999,100,now,now));assert.ok(x>=-180&&x<=180&&Math.abs(y)<85); }
});
test('location: no watch before explicit start, and denial never creates one',async()=>{
 let watches=0; const states=[];
 const s=new NearbySession({permission:async()=>false,watch:async()=>{watches++;return ()=>{}}},v=>states.push(v));
 assert.equal(states.length,0);await s.start();assert.equal(watches,0);assert.equal(states.at(-1).phase,'denied');
 s.stop();
});
test('location: Android permission handoff does not cancel explicit request or track in background',async()=>{
 assert.equal(stopOnBackground('requesting'),false);
 for(const phase of ['locating','ready','off'])assert.equal(stopOnBackground(phase),true);
 let grant, watched=0, foreground=true;const states=[];
 const s=new NearbySession({permission:()=>new Promise(resolve=>grant=resolve),watch:async()=>{watched++;return ()=>{}}},v=>states.push(v),Date.now,()=>foreground);
 const pending=s.start();assert.equal(states.at(-1).phase,'requesting');
 foreground=false;grant(true);await pending;
 assert.equal(watched,0);assert.deepEqual(states.at(-1),{phase:'off',area:null});
});
test('location: approximate-only Android permission does not misplace a neighbourhood avatar',async()=>{
 let watches=0;const states=[];
 const s=new NearbySession({permission:async()=> 'precision-needed',watch:async()=>{watches++;return ()=>{}}},v=>states.push(v));
 await s.start();assert.equal(watches,0);assert.deepEqual(states.at(-1),{phase:'precision-needed',area:null});
});
test('location: cancellation during permission and subscription setup prevents late activation',async()=>{
 let grant; let watched=0;
 const s=new NearbySession({permission:()=>new Promise(r=>grant=r),watch:async()=>{watched++;return ()=>{}}},()=>{});
 const pending=s.start();s.stop();grant(true);await pending;assert.equal(watched,0);
 let receive,ready,cancelled=0;const states=[];
 const s2=new NearbySession({permission:async()=>true,watch:(r)=>{receive=r;return new Promise(resolve=>ready=resolve)}},v=>states.push(v),()=>now);
 const pending2=s2.start();await Promise.resolve();s2.stop();receive(coarseArea(20,70,10,now,now));ready(()=>cancelled++);await pending2;
 assert.equal(cancelled,1);assert.deepEqual(states.at(-1),{phase:'off',area:null});
});
test('location: expiry clears area, stops updates and ignores late callbacks',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});let receive,cancelled=0;const states=[];
 const s=new NearbySession({permission:async()=>true,watch:async r=>{receive=r;return ()=>cancelled++}},v=>states.push(v),()=>now);
 await s.start();receive(coarseArea(20,70,100,now,now));assert.equal(states.at(-1).phase,'ready');
 t.mock.timers.tick(AREA_TTL);assert.deepEqual(states.at(-1),{phase:'expired',area:null});assert.equal(cancelled,1);
 receive(coarseArea(20,70,100,now,now));assert.equal(states.at(-1).phase,'expired');s.stop();
});
test('location: unavailable fixes time out without indefinite collection',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const states=[];let cancelled=0;
 const s=new NearbySession({permission:async()=>true,watch:async()=>()=>cancelled++},v=>states.push(v));await s.start();
 t.mock.timers.tick(60000);assert.equal(states.at(-1).phase,'unavailable');assert.equal(cancelled,1);s.stop();
});
test('location: foreground-only config and adapter have no persistence or server calls',async()=>{
 const config=JSON.parse(await readFile(new URL('../app.json',import.meta.url),'utf8')).expo;
 const options=config.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-location')[1];
 assert.equal(options.isAndroidBackgroundLocationEnabled,false);assert.equal(options.isIosBackgroundLocationEnabled,false);
 assert.ok(config.android.blockedPermissions.includes('android.permission.ACCESS_BACKGROUND_LOCATION'));
 for(const file of ['locationDriver.ts','locationDriver.web.ts','nearbyLocation.ts']){
  const source=await readFile(new URL('../src/'+file,import.meta.url),'utf8');
  assert.doesNotMatch(source,/console\.|fetch\(|\.rpc\(|AsyncStorage|localStorage|startLocationUpdatesAsync|requestBackgroundPermissionsAsync/);
 }
});
