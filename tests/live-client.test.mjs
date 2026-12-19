import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authConfiguration, mapStyleURL, safeServiceError, MAP_CAMERA, MAP_MAX_ZOOM } from '../src/runtimeConfig.ts';
import { chunkStorage } from '../src/chunkStorage.ts';
import { CommandTicket, readSnapshot } from '../src/liveCommands.ts';
import { createSocialState } from '../src/social.ts';
import { readFile } from 'node:fs/promises';

test('client config accepts public keys only and refuses foreign/insecure URLs', () => {
 const url='https://'+'a'.repeat(20)+'.supabase.co';
 assert.ok(authConfiguration(url,'sb_publishable_test'));
 for(const key of ['sb_secret_private','eyJroleService','',undefined]) assert.equal(authConfiguration(url,key),null);
 for(const bad of ['http://'+url.slice(8),url+'/path',url+'.evil.test','https://evil.test']) assert.equal(authConfiguration(bad,'sb_publishable_test'),null);
});
test('map configuration cannot inject endpoints; view represents geography, not GPS',()=>{
 assert.match(mapStyleURL('style-id','a'.repeat(20)),/^https:\/\/api.maptiler.com\/maps\/style-id\/style.json\?key=/);
 for(const bad of ['../private','style?token=x','https://bad.test']) assert.equal(mapStyleURL(bad,'a'.repeat(20)),null);
 assert.equal(mapStyleURL('style-id',''),null); assert.equal(MAP_CAMERA.pitch,0); assert.equal(MAP_MAX_ZOOM,15);
});
test('service errors redact unknown server messages and explain session/quota failures',()=>{
 assert.equal(safeServiceError({message:'secret-token private-message latitude=123'}).includes('secret'),false);
 assert.match(safeServiceError({status:401}),/expired/); assert.match(safeServiceError({status:429}),/minute/);
 assert.match(safeServiceError({code:'email_not_confirmed'}),/Confirm/);
 assert.match(safeServiceError({code:'PGRST202'}),/not installed/);
});
function memoryStore(){const values=new Map();return {values,async getItem(k){return values.get(k)??null},async setItem(k,v){assert.ok(Buffer.byteLength(v)<=2048);values.set(k,Buffer.from(v).toString())},async removeItem(k){values.delete(k)}};}
test('encrypted-session adapter round-trips large Unicode sessions with small chunks',async()=>{
 const base=memoryStore();let id=0;const s=chunkStorage(base,()=>String(++id));const value='x'+'🎵'.repeat(1400);
 await s.setItem('session',value);assert.equal(await s.getItem('session'),value);
 await s.setItem('session','replacement');assert.equal(await s.getItem('session'),'replacement');assert.equal(base.values.size,2);
 await s.removeItem('session');assert.equal(base.values.size,0);
});
test('failed secure-store commits preserve previous session and clean new chunks',async()=>{
 const base=memoryStore();let id=0;const s=chunkStorage(base,()=>String(++id));await s.setItem('session','old');
 const original=base.setItem;base.setItem=async(k,v)=>{if(k==='session')throw Error('disk full');await original(k,v)};
 await assert.rejects(s.setItem('session','new')); assert.equal(await s.getItem('session'),'old');assert.equal(base.values.size,2);
});
test('session storage rejects malformed manifests, missing chunks and oversized values',async()=>{
 const base=memoryStore(),s=chunkStorage(base,()=> 'one');base.values.set('session','{"id":"../x","count":9999}');assert.equal(await s.getItem('session'),null);
 base.values.set('session','{"id":"one","count":1}');assert.equal(await s.getItem('session'),null);
 await assert.rejects(s.setItem('session','x'.repeat(51201)));
});
test('session mutations are serialized so a late save cannot undo sign-out',async()=>{
 const base=memoryStore();let id=0;const s=chunkStorage(base,()=>String(++id));
 await Promise.all([s.setItem('session','new'),s.removeItem('session')]);assert.equal(await s.getItem('session'),null);
});
test('uncertain commands retry with the same ID and block divergent actions',()=>{
 const c=new CommandTicket(),a={type:'message',chatId:'chat',body:'hello',offline:false};let id=0;
 assert.equal(c.begin('anonymous',a,()=>String(++id)),'1');assert.throws(()=>c.begin('anonymous',a,()=>String(++id)),/Wait/);
 c.finish(false);assert.throws(()=>c.begin('public',a,()=>String(++id)),/unchanged/);
 assert.throws(()=>c.begin('anonymous',{...a,body:'different'},()=>String(++id)),/unchanged/);
 assert.equal(c.begin('anonymous',a,()=>String(++id)),'1');c.finish(true);assert.equal(c.blocked,false);
 assert.equal(c.begin('anonymous',a,()=>String(++id)),'2');
});
test('live snapshots reject demo data, persona mismatches, secrets and precise coordinates',()=>{
 const s=createSocialState(Date.now());assert.throws(()=>readSnapshot(s,'anonymous'));s.live=true;assert.equal(readSnapshot(s,'anonymous'),s);
 assert.throws(()=>readSnapshot(s,'public'));assert.throws(()=>readSnapshot({...s,email:'private'},'anonymous'));
 assert.throws(()=>readSnapshot({...s,extra:{coordinates:[1,2]}},'anonymous'));
 s.spaces.anonymous.visibility.area=true;assert.throws(()=>readSnapshot(s,'anonymous'));
});
test('browser preview never persists access/refresh tokens; native storage stays encrypted',async()=>{
 const web=await readFile(new URL('../src/sessionStorage.web.ts',import.meta.url),'utf8');const native=await readFile(new URL('../src/sessionStorage.ts',import.meta.url),'utf8');
 assert.equal(web.includes('localStorage'),false);assert.match(web,/endsWith\('-code-verifier'\)/);assert.match(native,/WHEN_UNLOCKED_THIS_DEVICE_ONLY/);
});
