import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const users = Array.from({length:3},()=>randomUUID());
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,last_sign_in_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
for(const id of users) await db.query('insert into auth.users(id) values($1)',[id]);
await db.exec(await readFile(new URL('../supabase/migrations/202610110001_lay_core.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/migrations/202610110002_topics_avatars.sql',import.meta.url),'utf8'));
async function as(id,fn){
 await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id??'']);
 await db.exec('set role '+(id?'authenticated':'anon'));
 try{return await fn();}finally{await db.exec('reset role');}
}
const snapshot=(id,persona='anonymous')=>as(id,async()=> (await db.query('select public.lay_snapshot($1) data',[persona])).rows[0].data);
const command=(id,action,persona='anonymous',request=randomUUID())=>as(id,async()=>(await db.query('select public.lay_command($1,$2::jsonb,$3) data',[persona,JSON.stringify(action),request])).rows[0].data);
let alice,bob,postId,chatId;
test('database: expanded catalogue persists through existing authenticated RPCs',async()=>{
 let s=await snapshot(users[2]); assert.equal(s.catalogVersion,2);
 const alias=s.spaces.anonymous.profile.alias;
 for(const avatar of ['cat','bunny','bear','frog','ghost','cloud','fox','panda','sun']){
  s=await command(users[2],{type:'profile',alias,bio:'Catalogue test',avatar});
  assert.equal(s.spaces.anonymous.profile.avatar,avatar);
 }
 for(const community of ['screen time','politics','internet culture','gaming']){
  s=await command(users[2],{type:'post',community,title:'Catalogue test',body:'Testing a new topic.'});
  assert.ok(s.spaces.anonymous.posts.some(p=>p.community===community));
  await command(users[2],{type:'join',community});
 }
 await assert.rejects(command(users[2],{type:'profile',alias,bio:'',avatar:'unknown'}));
 // Keep the pre-existing tests' empty-feed fixtures intact.
 await db.query('delete from lay_private.posts where author in(select id from lay_private.profiles where account_id=$1)',[users[2]]);
 await db.query('delete from lay_private.rate_windows where account_id=$1',[users[2]]);
});
test('database: anonymous callers and direct private-table reads are denied',async()=>{
 await assert.rejects(snapshot(null));
 await assert.rejects(as(users[0],()=>db.query('select * from lay_private.profiles')));
 const r=await db.query("select count(*)::int n from pg_tables where schemaname='lay_private' and not rowsecurity");
 assert.equal(r.rows[0].n,0);
});
test('database: personas bootstrap independently without returning account IDs',async()=>{
 alice=await snapshot(users[0]); bob=await snapshot(users[1]);
 assert.notEqual(alice.spaces.anonymous.profile.alias,alice.spaces.public.profile.alias);
 assert.notEqual(alice.spaces.anonymous.profile.alias,bob.spaces.anonymous.profile.alias);
 assert.equal(JSON.stringify(alice).includes(users[0]),false);
 assert.deepEqual(alice.spaces.anonymous.posts,[]);
 assert.deepEqual(alice.spaces.anonymous.chats,[]);
 await assert.rejects(snapshot(users[0],'admin'));
});
test('database: a submitted account/author ID cannot impersonate another persona',async()=>{
 const s=await command(users[0],{type:'post',author:users[1],account_id:users[1],community:'after hours',title:'A small hello',body:'A genuine thought.'});
 const p=s.spaces.anonymous.posts[0]; postId=p.id; assert.equal(p.alias,alice.spaces.anonymous.profile.alias); assert.equal(p.mine,true);
 const b=await snapshot(users[1]); assert.equal(b.spaces.anonymous.posts[0].mine,false);
 assert.equal(JSON.stringify(b).includes(alice.spaces.public.profile.alias),false);
});
test('database: validation and cross-persona deletion fail safely',async()=>{
 await assert.rejects(command(users[1],{type:'delete-post',postId}));
 await assert.rejects(command(users[0],{type:'delete-post',postId},'public'));
 await assert.rejects(command(users[0],{type:'post',community:'unknown',title:'Okay',body:'Text'}));
 await assert.rejects(command(users[0],{type:'post',community:'after hours',title:'x',body:'Text'}));
 await assert.rejects(command(users[0],{type:'reply',postId,body:'Hello',parentId:randomUUID()}));
});
test('database: nested replies, idempotent retries and saved threads persist',async()=>{
 const request=randomUUID(),action={type:'reply',postId,parentId:null,body:'Hello back.'};
 let s=await command(users[1],action,'anonymous',request);
 s=await command(users[1],action,'anonymous',request);
 assert.equal(s.spaces.anonymous.posts[0].replies.length,1);
 const parentId=s.spaces.anonymous.posts[0].replies[0].id;
 s=await command(users[0],{type:'reply',postId,parentId,body:'Glad you are here.'});
 assert.equal(s.spaces.anonymous.posts[0].replies.length,2);
 s=await command(users[1],{type:'save',postId}); assert.deepEqual(s.spaces.anonymous.saved,[postId]);
 assert.deepEqual((await snapshot(users[1],'public')).spaces.public.saved,[]);
});
test('database: vote, community membership and profile updates are persona-scoped',async()=>{
 let s=await command(users[1],{type:'vote',postId}); assert.deepEqual(s.spaces.anonymous.votes,[postId]);
 s=await command(users[1],{type:'join',community:'after hours'}); assert.deepEqual(s.spaces.anonymous.joined,['after hours']);
 s=await command(users[1],{type:'profile',alias:'test.bob',bio:'Hello',avatar:'star'});
 assert.equal(s.spaces.anonymous.profile.alias,'test.bob');
 assert.equal(s.spaces.public.profile.alias,bob.spaces.public.profile.alias);
 await assert.rejects(command(users[1],{type:'profile',alias:alice.spaces.anonymous.profile.alias,bio:'',avatar:'moon'}));
 bob=s;
});
test('database: accepted invitations are required; third parties cannot read or send',async()=>{
 let s=await command(users[0],{type:'request-chat',alias:bob.spaces.anonymous.profile.alias,intro:'Want to talk?'}); chatId=s.spaces.anonymous.chats[0].id;
 assert.equal(s.spaces.anonymous.chats[0].status,'outgoing');
 await assert.rejects(command(users[0],{type:'message',chatId,body:'Too soon'}));
 await assert.rejects(command(users[0],{type:'accept',chatId}));
 await assert.rejects(command(users[2],{type:'accept',chatId}));
 await command(users[1],{type:'accept',chatId});
 const req=randomUUID(),msg={type:'message',chatId,body:'PRIVATE_TEST_BODY'};
 await command(users[0],msg,'anonymous',req); s=await command(users[0],msg,'anonymous',req);
 assert.equal(s.spaces.anonymous.chats[0].messages.length,1);
 assert.equal((await snapshot(users[1])).spaces.anonymous.chats[0].messages[0].body,'PRIVATE_TEST_BODY');
 assert.equal(JSON.stringify(await snapshot(users[2])).includes('PRIVATE_TEST_BODY'),false);
 assert.deepEqual((await snapshot(users[0],'public')).spaces.public.chats,[]);
 await assert.rejects(command(users[2],{type:'message',chatId,body:'Intruder'}));
});
test('database: mute/unmute and cross-persona blocks hide content and stop chat',async()=>{
 await command(users[1],{type:'mute',alias:alice.spaces.anonymous.profile.alias});
 assert.equal((await snapshot(users[1])).spaces.anonymous.posts.length,0);
 await command(users[1],{type:'unmute',alias:alice.spaces.anonymous.profile.alias});
 assert.equal((await snapshot(users[1])).spaces.anonymous.posts.length,1);
 await command(users[1],{type:'block',alias:alice.spaces.anonymous.profile.alias});
 assert.equal((await snapshot(users[1],'public')).spaces.public.posts.length,0);
 assert.equal((await snapshot(users[1])).spaces.anonymous.chats.length,0);
 await assert.rejects(command(users[0],{type:'message',chatId,body:'Blocked'}));
 await command(users[1],{type:'unblock',alias:alice.spaces.anonymous.profile.alias});
 assert.equal((await snapshot(users[1])).spaces.anonymous.chats.length,1);
});
test('database: reports are private, validated, and paired with blocking',async()=>{
 await assert.rejects(command(users[2],{type:'report',alias:alice.spaces.anonymous.profile.alias,reason:'invalid'}));
 await command(users[2],{type:'report',alias:alice.spaces.anonymous.profile.alias,reason:'Spam'});
 assert.equal((await db.query('select count(*)::int n from lay_private.reports')).rows[0].n,1);
 await assert.rejects(as(users[0],()=>db.query('select * from lay_private.reports')));
});
test('database: rate limit is enforced across both personas',async()=>{
 await db.query('delete from lay_private.rate_windows where account_id=$1',[users[2]]);
 for(let i=0;i<30;i++) await command(users[2],{type:'join',community:'on repeat'},i%2?'anonymous':'public');
 await assert.rejects(command(users[2],{type:'join',community:'on repeat'}),/Wait a minute/);
});
test('database: exports omit other personas and other peoples private messages',async()=>{
 const r=await as(users[1],()=>db.query("select public.lay_export('anonymous') data"));
 assert.equal(JSON.stringify(r.rows[0].data).includes('PRIVATE_TEST_BODY'),false);
 assert.equal(JSON.stringify(r.rows[0].data).includes(bob.spaces.public.profile.alias),false);
});
test('database: account deletion requires recent login and removes owner data',async()=>{
 await db.query("update auth.users set last_sign_in_at=now()-interval '1 hour' where id=$1",[users[2]]);
 await assert.rejects(as(users[2],()=>db.query('select public.lay_delete_account()')));
 await db.query('update auth.users set last_sign_in_at=now() where id=$1',[users[2]]);
 await assert.rejects(as(users[2],()=>db.query('select public.lay_delete_account()')));
 await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({amr:[{method:'password',timestamp:Math.floor(Date.now()/1000)-3600}]})]);
 await assert.rejects(as(users[2],()=>db.query('select public.lay_delete_account()')));
 await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({amr:[{method:'password',timestamp:Math.floor(Date.now()/1000)}]})]);
 await as(users[2],()=>db.query('select public.lay_delete_account()'));
 assert.equal((await db.query('select count(*)::int n from lay_private.profiles where account_id=$1',[users[2]])).rows[0].n,0);
 await assert.rejects(snapshot(users[2]));
});
after(()=>db.close());
