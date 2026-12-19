import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { coarseArea } from '../src/nearbyLocation.ts';
import { broadAreaCenter, nearbyDisplaySlots, projectNearbySnapshot, publicAreaCell } from '../src/nearbyDiscovery.ts';
import { assertPublicPayload } from '../src/domain.ts';

const now=Date.now();
test('broad cell derives only from the private coarse cell and presentation slots are not fixes',()=>{
 const a=coarseArea(19.07612,72.87745,80,now,now),b=coarseArea(19.0768,72.8778,80,now,now);
 const cell=publicAreaCell(a,now);assert.equal(cell,publicAreaCell(b,now));assert.match(cell,/^broad1:/);
 assert.ok(broadAreaCenter(cell));assert.equal(publicAreaCell(a,now+120000),null);
 const people=Array.from({length:12},(_,i)=>({alias:`fictional.${i+10}`,avatar:'leaf'}));
 const slots=nearbyDisplaySlots(cell,people,now);
 assert.equal(slots.length,12);assert.notDeepEqual(slots[0].center,[72.87745,19.07612]);
 assert.notDeepEqual(nearbyDisplaySlots(cell,people,now+120000)[0].center,slots[0].center);
 assertPublicPayload({cell,people}); // The network payload has no presentation geometry.
});
test('nearby response refuses account, Threads, precise and malformed profile data',()=>{
 const cell=publicAreaCell(coarseArea(19.076,72.877,80,now,now),now);
 const people=Array.from({length:9},(_,i)=>({alias:`person.${i+10}`,avatar:'cat'}));
 const payload={cell,people,expiresAt:now+60000};
 assert.deepEqual(projectNearbySnapshot(payload,cell,now).people,people);
 assert.deepEqual(projectNearbySnapshot({...payload,people:[]},cell,now).people,[]);
 for(const extra of [{accountId:'secret'},{threadsAlias:'hidden'},{latitude:19.076},{providerId:'secret'}])assert.throws(()=>projectNearbySnapshot({...payload,people:[{...people[0],...extra},...people.slice(1)]},cell,now));
 assert.throws(()=>projectNearbySnapshot({...payload,people:people.slice(0,8)},cell,now));
 assert.throws(()=>projectNearbySnapshot(payload,'broad1:1:1',now));
 assert.throws(()=>projectNearbySnapshot({...payload,expiresAt:now-1},cell,now));
});

const db=new PGlite(),users=Array.from({length:15},()=>randomUUID());
await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
create table auth.users(id uuid primary key,last_sign_in_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
for(const id of users)await db.query('insert into auth.users(id) values($1)',[id]);
for(const file of ['202610110001_lay_core.sql','202610110002_topics_avatars.sql','202610120003_identity_contexts.sql','202610120004_anime_topic.sql','202610120005_anilist_oauth.sql','202610130006_threads_identity_choice.sql','202610140007_nearby_presence.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
async function as(id,fn){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id??'']);await db.exec('set role '+(id?'authenticated':'anon'));try{return await fn();}finally{await db.exec('reset role');}}
const call=(id,action,cell=null)=>as(id,async()=>(await db.query('select public.lay_nearby_presence($1,$2) result',[action,cell])).rows[0].result);
const cell=publicAreaCell(coarseArea(19.076,72.877,80,now,now),now);
test('nearby SQL is authenticated-only, private and accepts broad cells only',async()=>{
 await assert.rejects(call(null,'publish',cell));await assert.rejects(call(users[0],'publish','area2:10900:2000'));
 await assert.rejects(as(users[0],()=>db.query('select * from lay_private.nearby_presence')));
 await assert.rejects(as(users[0],()=>db.query('select public.lay_nearby_prune()')));
 await assert.rejects(call(users[0],'list',cell));
 await assert.rejects(call(users[0],null,cell));
 await assert.rejects(as(users[0],()=>db.query('select * from lay_private.nearby_publish_limits')));
});
test('ten unblocked opted-in accounts reveal only main avatars; smaller groups reveal nobody',async()=>{
 for(let i=0;i<9;i++)await call(users[i],'publish',cell);
 assert.deepEqual((await call(users[0],'list',cell)).people,[]);
 await call(users[9],'publish',cell);
 const result=await call(users[9],'list',cell);
 assert.equal(result.people.length,9);assertPublicPayload(result);
 assert.doesNotMatch(JSON.stringify(result),new RegExp(users[0]+'|account_id|anonymous|threads|email|coordinates','i'));
 const main=await db.query("select alias from lay_private.profiles where account_id=$1 and persona='public'",[users[0]]);
 assert.equal(result.people.some(p=>p.alias===main.rows[0].alias),true);
 const target=await db.query("select id from lay_private.profiles where account_id=$1 and persona='public'",[users[0]]);
 await db.query('insert into lay_private.blocks(account_id,target) values($1,$2)',[users[8],target.rows[0].id]);
 assert.deepEqual((await call(users[8],'list',cell)).people,[]);
 for(let i=10;i<15;i++)await call(users[i],'publish',cell);
 const full=await call(users[14],'list',cell);assert.equal(full.people.length,14);
});
test('the entire snapshot expires by the earliest contributing peer, not just the caller',async()=>{
 await db.query("update lay_private.nearby_presence set expires_at=now()+interval '10 seconds' where account_id=$1",[users[1]]);
 const result=await call(users[13],'list',cell);
 const expected=(await db.query("select floor(extract(epoch from expires_at)*1000)::float8 expiry from lay_private.nearby_presence where account_id=$1",[users[1]])).rows[0].expiry;
 assert.equal(result.expiresAt,expected);assert.equal(result.people.length,14);
});
test('leaving and expiry remove visibility; no arbitrary-cell browsing or rapid republishing',async()=>{
 for(let i=10;i<15;i++)await call(users[i],'leave');
 await assert.rejects(call(users[9],'publish',cell));
 await assert.rejects(call(users[9],'list','broad1:2180:2000'));
 await call(users[9],'leave');await assert.rejects(call(users[9],'list',cell));
 await assert.rejects(call(users[9],'publish',cell)); // Leave cannot reset the cooldown.
 await db.query("update lay_private.nearby_presence set expires_at=now()-interval '1 second' where account_id=$1",[users[7]]);
 const result=await call(users[6],'list',cell);assert.deepEqual(result.people,[]);
 await db.query("update lay_private.nearby_publish_limits set last_shared_at=now()-interval '6 minutes'");
 await db.exec('set role service_role');try{assert.ok((await db.query('select public.lay_nearby_prune() removed')).rows[0].removed>=1);}finally{await db.exec('reset role');}
 assert.equal((await db.query('select count(*)::int n from lay_private.nearby_publish_limits')).rows[0].n,0);
});
after(()=>db.close());
