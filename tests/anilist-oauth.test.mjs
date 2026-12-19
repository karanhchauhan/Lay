import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {hash,seal,unseal} from '../supabase/functions/anilist-oauth/crypto.ts';
import {makeAniListHandler} from '../supabase/functions/anilist-oauth/handler.ts';
import {projectConnectedAnime} from '../src/connectedAnimeData.ts';
import {storyDashboardPreview} from '../src/storyDashboardModel.ts';
import {ANILIST_DASHBOARD_QUERY,projectOwnerTopTitles} from '../src/anilist.ts';
const secret='fictional-client-secret-for-tests-only',owner=randomUUID(),other=randomUUID(),state='a'.repeat(64),challenge='b'.repeat(64),cipher='v1.'+'encrypted-fixture'.repeat(10),base='https://lay-project.example.invalid';
const db=new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
create table auth.users(id uuid primary key,last_sign_in_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
await db.query('insert into auth.users values($1),($2)',[owner,other]);
for(const file of ['202610110001_lay_core.sql','202610110002_topics_avatars.sql','202610120003_identity_contexts.sql','202610120004_anime_topic.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/migrations/202610120005_anilist_oauth.sql',import.meta.url),'utf8'));
async function call(op,id=owner,s=null,c=null,envelope=null,expiry=null,role='service_role'){
 await db.exec('set role '+role);try{return (await db.query('select public.lay_anilist_backend($1,$2,$3,$4,$5,$6) result',[op,id,s,c,envelope,expiry])).rows[0].result;}finally{await db.exec('reset role');}
}
test('provider database: clients cannot read token tables or execute the server helper, even with their own actor ID',async()=>{
 for(const role of ['anon','authenticated']){
  await assert.rejects(call('status',owner,null,null,null,null,role));
  await db.exec('set role '+role);try{await assert.rejects(db.query('select * from lay_private.anilist_connections'));}finally{await db.exec('reset role');}
 }
 const result=await db.query("select count(*)::int n from pg_tables where schemaname='lay_private' and rowsecurity");assert.equal(result.rows[0].n,15);
});
test('provider database: single-use state, account-bound proof and expiry protect the callback/finish boundary',async()=>{
 await call('begin',owner,state,challenge);await call('claim',null,state);
 await assert.rejects(call('claim',null,state));
 await call('receive',owner,state,null,cipher,new Date(Date.now()+86400000).toISOString());
 assert.equal((await call('status')).connected,false); // Receiving alone never binds an account.
 await assert.rejects(call('finish',other,state,challenge));await assert.rejects(call('finish',owner,state,'c'.repeat(64)));
 assert.equal((await call('finish',owner,state,challenge)).connected,true);
 assert.equal((await call('finish',owner,state,challenge)).connected,true); // Lost-response retry is idempotent.
 assert.equal((await call('status',other)).connected,false);
 assert.doesNotMatch(JSON.stringify(await call('status')),/ciphertext|account_id|token/);
 const flow=await db.query('select ciphertext from lay_private.anilist_flows where account_id=$1',[owner]);assert.equal(flow.rows[0].ciphertext,null);
});
test('provider database: read throttling, stale flow cleanup, disconnect and account deletion include token records',async()=>{
 await call('read');await assert.rejects(call('read'));
 await call('disconnect');assert.equal((await call('status')).connected,false);
 await assert.rejects(call('read'));
 await call('begin',other,'d'.repeat(64),'e'.repeat(64));await db.query("update lay_private.anilist_flows set expires_at=now()-interval '1 second' where account_id=$1",[other]);
 await assert.rejects(call('claim',null,'d'.repeat(64))); // Rolled back calls can't commit cleanup.
 await call('status',other);assert.equal((await db.query('select phase from lay_private.anilist_flows where account_id=$1',[other])).rows[0].phase,'expired');
 await db.query('delete from auth.users where id=$1',[other]);assert.equal((await db.query('select count(*)::int n from lay_private.anilist_flows where account_id=$1',[other])).rows[0].n,0);
});
test('provider database: authorization attempts are bounded across replacing/retrying a pending flow',async()=>{
 await call('begin',owner,'f'.repeat(64),challenge);await call('begin',owner,'1'.repeat(64),challenge);await call('begin',owner,'2'.repeat(64),challenge);
 await assert.rejects(call('begin',owner,'3'.repeat(64),challenge)); // Four starts in ten minutes, including prior flow.
});
test('token encryption: opaque, randomized, account-bound and authenticated; secret rotation/tampering fail closed',async()=>{
 const value={token:'fictional-bearer-token',id:42},a=await seal(secret,owner,value),b=await seal(secret,owner,value);
 assert.notEqual(a,b);assert.doesNotMatch(a,/fictional-bearer-token/);assert.deepEqual(await unseal(secret,owner,a),value);
 await assert.rejects(unseal(secret,other,a));await assert.rejects(unseal(secret+'changed',owner,a));await assert.rejects(unseal(secret,owner,a.slice(0,-8)+'AAAAAAAA'));
});
const post=body=>new Request(base+'/functions/v1/anilist-oauth',{method:'POST',headers:{Authorization:'Bearer '+'test-session-'.repeat(5),'Content-Type':'application/json',Origin:'http://localhost:8081'},body:JSON.stringify(body)});
test('edge function: authenticates POSTs through Auth, rejects foreign origins/malformed callback, no secrets in errors',async()=>{
 const handler=makeAniListHandler({url:base,serviceKey:'fictional-service-key',clientSecret:secret},async()=>new Response('private diagnostics',{status:401}));
 assert.deepEqual(await (await handler(new Request(base+'/functions/v1/anilist-oauth'))).json(),{service:'lay-anilist-oauth',version:2,revision:'2026-10-15-owner-titles'});
 assert.equal((await handler(post({action:'status'}))).status,401);
 const missing=new Request(base+'/functions/v1/anilist-oauth',{method:'POST',body:'{}'});assert.equal((await handler(missing)).status,401);
 const callback=await handler(new Request(base+'/functions/v1/anilist-oauth/callback?code=fictional'));assert.equal(callback.status,400);assert.doesNotMatch(await callback.text(),/fictional-service|client-secret|diagnostics/);
 const foreign=new Request(base+'/functions/v1/anilist-oauth',{method:'POST',headers:{Origin:'https://evil.example'},body:'{}'});assert.equal((await handler(foreign)).status,403);
 const disabled=makeAniListHandler({url:base,serviceKey:'fixture',clientSecret:''});assert.equal((await disabled(post({action:'start',challenge}))).status,503);
});
test('edge callback: encrypts tokens, never returns provider identity/token, and requires original client proof to finish',async()=>{
 const token='fictional-test-token-long-enough-not-real';let received,operations=[];
 const fetcher=async(url,init)=>{
  if(url.includes('/rest/v1/rpc')){const body=JSON.parse(init.body);operations.push(body.p_op);if(body.p_op==='claim')return Response.json({owner});if(body.p_op==='receive')received=body;return Response.json({});}
  if(url.endsWith('/oauth/token'))return Response.json({access_token:token,token_type:'Bearer',expires_in:31536000});
  if(url==='https://graphql.anilist.co')return Response.json({data:{Viewer:{id:42}}});throw Error('Unexpected request');
 };
 const handler=makeAniListHandler({url:base,serviceKey:'fixture',clientSecret:secret},fetcher);
 const response=await handler(new Request(base+'/functions/v1/anilist-oauth/callback?state='+state+'&code=fixture-code'));
 assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),'text/html; charset=utf-8');
 const page=await response.text();assert.match(page,/href="lay-dev:\/\/anilist-return"/);assert.match(page,/Finish connection/);
 assert.doesNotMatch(page,/fictional-test-token|"id"|42|owner|fixture-code|state=/);
 assert.deepEqual(operations,['claim','receive']);assert.doesNotMatch(received.p_cipher,/fictional-test-token/);
 assert.deepEqual(await unseal(secret,owner,received.p_cipher),{token,id:42});
});
test('edge connected dashboard: owner-only bounded public aggregates omit per-title progress, tokens, usernames and private entries',async()=>{
 const token='fictional-test-token-long-enough-not-real',encrypted=await seal(secret,owner,{token,id:42});let gqlCalls=0;
 const fetcher=async(url,init)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:owner});
  if(url.includes('/rest/v1/rpc'))return Response.json({ciphertext:encrypted});
  gqlCalls++;const {variables}=JSON.parse(init.body),kind=variables.type;
  const entry={private:false,status:'COMPLETED',score:85,progress:10,progressVolumes:2,media:{id:1,type:kind,isAdult:false,genres:['Drama'],duration:24,format:kind==='ANIME'?'TV':'MANGA',countryOfOrigin:'JP',title:{userPreferred:'Fixture title'},coverImage:{medium:'https://s4.anilist.co/file/anilistcdn/media/manga/cover/fixture.jpg'}}};
  return Response.json({data:{Page:{pageInfo:{hasNextPage:false},mediaList:[entry,{...entry,private:true,media:{...entry.media,id:2}}]}}});
 };
 const handler=makeAniListHandler({url:base,serviceKey:'fixture',clientSecret:secret},fetcher,()=>1000,async()=>{}),response=await handler(post({action:'dashboard'}));
 assert.equal(response.status,200);const payload=await response.json();assert.equal(gqlCalls,2);assert.equal(payload.rows[0].metrics.episodes,10);assert.equal(payload.rows[1].metrics.chapters,10);
 assert.doesNotMatch(JSON.stringify(payload),/progress|fictional-test-token|"id"|username|ciphertext|owner/);
 assert.deepEqual(payload.rows[0].topTitles,[{title:'Fixture title',coverUrl:'https://s4.anilist.co/file/anilistcdn/media/manga/cover/fixture.jpg'}]);
 assert.equal(projectConnectedAnime(payload,1001).rows[0].topTitles[0].title,'Fixture title');
});
test('connected snapshot projection rejects stale/bad numbers and discards extra identity/history fields',()=>{
 const payload={source:'anilist-connected',rows:storyDashboardPreview(),observedAt:1000,expiresAt:301000,username:'private-name',token:'do-not-retain'};
 const safe=projectConnectedAnime(payload,1001);assert.doesNotMatch(JSON.stringify(safe),/private-name|token|username/);
 const skewed=projectConnectedAnime(payload,900);assert.equal(skewed.observedAt,900);assert.equal(skewed.expiresAt,300900);
 assert.throws(()=>projectConnectedAnime({...payload,observedAt:62000,expiresAt:362000},1000));
 assert.throws(()=>projectConnectedAnime(payload,301000));assert.throws(()=>projectConnectedAnime({...payload,rows:[payload.rows[0],payload.rows[0]]},1001));
 assert.throws(()=>projectConnectedAnime({...payload,rows:[{...payload.rows[0],loaded:9999},payload.rows[1]]},1001));
 assert.throws(()=>projectConnectedAnime({...payload,rows:[{...payload.rows[0],topTitles:[{title:'Safe title',coverUrl:'https://evil.example/track.png'}]},payload.rows[1]]},1001));
});
test('owner title cards request bounded covers and discard private, adult or foreign-host art',()=>{
 assert.match(ANILIST_DASHBOARD_QUERY,/coverImage\{medium\}/);
 const base={private:false,status:'COMPLETED',score:92,media:{id:41,type:'ANIME',isAdult:false,title:{userPreferred:'A good story'},coverImage:{medium:'https://s4.anilist.co/image.jpg'}}};
 const entries=[base,{...base,private:true,media:{...base.media,id:42}},{...base,media:{...base.media,id:43,isAdult:true}},{...base,media:{...base.media,id:44,coverImage:{medium:'https://tracker.example/image.jpg'}}}];
 assert.deepEqual(projectOwnerTopTitles({data:{Page:{mediaList:entries}}}),[
  {id:41,kind:'ANIME',title:'A good story',coverUrl:'https://s4.anilist.co/image.jpg',score:92},
  {id:44,kind:'ANIME',title:'A good story',coverUrl:null,score:92}
 ]);
});
test('connected UI removes username lookup and password eye stays default-hidden with lifecycle guards',async()=>{
 for(const path of ['src/AniListPanel.tsx','src/AniListStoryAtlas.tsx','src/AniListConnect.tsx']){
  const source=await readFile(new URL('../'+path,import.meta.url),'utf8');assert.doesNotMatch(source,/Public AniList username|Explore AniList overlap|TextInput|readLibrary\(/);
 }
 const auth=await readFile(new URL('../src/AuthGate.tsx',import.meta.url),'utf8');assert.match(auth,/secureTextEntry=\{password&&!revealed\}/);assert.match(auth,/Show password/);assert.match(auth,/Hide password/);assert.match(auth,/key=\{mode\}/);assert.match(auth,/if\(state!=='active'\)hide\(\)/);
});
test('native AniList handoff preserves the original sheet behind the privacy cover and never passes proof through the return link',async()=>{
 const shell=await readFile(new URL('../src/LiveShell.tsx',import.meta.url),'utf8');
 const sheet=await readFile(new URL('../src/mobile.tsx',import.meta.url),'utf8');
 const connection=await readFile(new URL('../src/AniListConnect.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(shell,/\{!background && <View style=\{m\.frame\}/);
 assert.match(shell,/background && \{ opacity: 0 \}/);
 assert.match(sheet,/visible=\{foreground\}/);
 assert.match(connection,/lay-dev:\/\/anilist-return/);
 assert.match(connection,/Finish connection/);
});
after(()=>db.close());
