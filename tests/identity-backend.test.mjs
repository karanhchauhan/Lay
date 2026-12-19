import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),users=Array.from({length:3},()=>randomUUID());
await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,last_sign_in_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
for(const id of users)await db.query('insert into auth.users(id) values($1)',[id]);
for(const file of ['202610110001_lay_core.sql','202610110002_topics_avatars.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
async function as(id,fn){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id??'']);await db.exec('set role '+(id?'authenticated':'anon'));try{return await fn();}finally{await db.exec('reset role');}}
const snap=(id,kind='public')=>as(id,async()=>(await db.query('select public.lay_snapshot($1) data',[kind])).rows[0].data);
const cmd=(id,kind,action)=>as(id,async()=>(await db.query('select public.lay_command($1,$2::jsonb,$3) data',[kind,JSON.stringify(action),randomUUID()])).rows[0].data);
const before=await snap(users[0]);await snap(users[1]);
const profiles=(await db.query('select id,account_id,persona,alias from lay_private.profiles')).rows;
const a=profiles.find(p=>p.account_id===users[0]&&p.persona==='public'),b=profiles.find(p=>p.account_id===users[1]&&p.persona==='anonymous');
await db.query("insert into lay_private.conversations(sender,recipient,intro) values($1,$2,'LEGACY_CROSS_ZONE')",[a.id,b.id]);
await db.exec(await readFile(new URL('../supabase/migrations/202610120003_identity_contexts.sql',import.meta.url),'utf8'));
await db.exec(await readFile(new URL('../supabase/migrations/202610120004_anime_topic.sql',import.meta.url),'utf8'));
let alice,bob,mainChat,threadChat;
test('identity migration: preserves existing profiles/content and grants only authenticated guarded functions',async()=>{
 alice=await snap(users[0]);bob=await snap(users[1]);
 assert.equal(alice.identityVersion,3);assert.deepEqual(alice.spaces.public.profile,before.spaces.public.profile);assert.deepEqual(alice.spaces.anonymous.profile,before.spaces.anonymous.profile);
 assert.equal(JSON.stringify(alice).includes('LEGACY_CROSS_ZONE'),false);
 assert.equal((await db.query("select count(*)::int n from lay_private.conversations where intro='LEGACY_CROSS_ZONE'")).rows[0].n,1);
 await assert.rejects(snap(null));await assert.rejects(as(users[0],()=>db.query("select lay_private.command_v2('public','{}',gen_random_uuid())")));
 await assert.rejects(as(null,()=>db.query("select public.lay_find_main_profile('anything')")));
 assert.equal((await db.query("select count(*)::int n from pg_tables where schemaname='lay_private' and not rowsecurity")).rows[0].n,0);
});
test('assigned identity: random for new accounts, persistent, immutable; main editing does not change it',async()=>{
 const s=await snap(users[2]);const fixed=s.spaces.anonymous.profile;
 assert.match(fixed.alias,/^[a-z]+\.[a-z]+\.[a-f0-9]{8}$/);
 await assert.rejects(cmd(users[2],'anonymous',{type:'profile',alias:'changed.name',bio:'',avatar:'star'}));
 await cmd(users[2],'public',{type:'profile',alias:'main.test',bio:'My main profile',avatar:'cat'});
 assert.deepEqual((await snap(users[2],'anonymous')).spaces.anonymous.profile,fixed);
 assert.deepEqual((await snap(users[2])).spaces.anonymous.profile,fixed);
});
test('anime topic migration: catalogue v3, new posts/membership work, retired records and identity guards survive',async()=>{
 const s=await snap(users[2],'anonymous');assert.equal(s.catalogVersion,3);assert.equal(s.identityVersion,3);
 const posted=await cmd(users[2],'anonymous',{type:'post',community:'anime & manga',title:'A shared anime world',body:'A spoiler-free thought'});
 assert.ok(posted.spaces.anonymous.posts.some(p=>p.community==='anime & manga'));
 const joined=await cmd(users[2],'anonymous',{type:'join',community:'anime & manga'});assert.ok(joined.spaces.anonymous.joined.includes('anime & manga'));
 await assert.rejects(cmd(users[2],'public',{type:'post',community:'anime & manga',title:'Wrong identity',body:'Not allowed'}));
 await cmd(users[2],'anonymous',{type:'post',community:'small discoveries',title:'Retained legacy category',body:'Old clients still remain valid'});
 assert.ok((await snap(users[2],'anonymous')).spaces.anonymous.posts.some(p=>p.community==='small discoveries'));
});
test('Threads: main profile cannot post/reply; anonymous feed exposes no main profile or provider identity',async()=>{
 const action={type:'post',community:'after hours',title:'Threads thought',body:'A story'};
 await assert.rejects(cmd(users[0],'public',action));const s=await cmd(users[0],'anonymous',action),id=s.spaces.anonymous.posts[0].id;
 await assert.rejects(cmd(users[1],'public',{type:'reply',postId:id,parentId:null,body:'Wrong context'}));
 assert.equal((await snap(users[1])).spaces.public.posts.length,0);
 const anonymous=await snap(users[1],'anonymous');assert.equal(anonymous.spaces.anonymous.posts[0].alias,alice.spaces.anonymous.profile.alias);
 assert.equal(JSON.stringify(anonymous).includes(alice.spaces.public.profile.alias),false);assert.equal(JSON.stringify(anonymous).includes(users[0]),false);
});
test('chat requests: main and Threads are isolated, self-accept and cross-context writes fail',async()=>{
 await assert.rejects(cmd(users[0],'public',{type:'request-chat',alias:bob.spaces.anonymous.profile.alias,intro:'Wrong space'}));
 let s=await cmd(users[0],'public',{type:'request-chat',alias:bob.spaces.public.profile.alias,intro:'Main hello'});mainChat=s.spaces.public.chats[0].id;
 s=await cmd(users[0],'anonymous',{type:'request-chat',alias:bob.spaces.anonymous.profile.alias,intro:'Threads hello'});threadChat=s.spaces.anonymous.chats[0].id;
 await assert.rejects(cmd(users[0],'public',{type:'accept',chatId:mainChat}));
 await assert.rejects(cmd(users[1],'public',{type:'accept',chatId:threadChat}));
 await cmd(users[1],'public',{type:'accept',chatId:mainChat});await cmd(users[1],'anonymous',{type:'accept',chatId:threadChat});
 await cmd(users[0],'public',{type:'message',chatId:mainChat,body:'MAIN_ONLY_BODY'});await cmd(users[0],'anonymous',{type:'message',chatId:threadChat,body:'THREADS_ONLY_BODY'});
 assert.equal(JSON.stringify(await snap(users[1])).includes('THREADS_ONLY_BODY'),false);assert.equal(JSON.stringify(await snap(users[1],'anonymous')).includes('MAIN_ONLY_BODY'),false);
 await assert.rejects(cmd(users[0],'anonymous',{type:'message',chatId:mainChat,body:'Wrong inbox'}));
 await assert.rejects(cmd(users[0],'public',{type:'message',chatId:threadChat,body:'Wrong inbox'}));
 await assert.rejects(cmd(users[2],'public',{type:'message',chatId:mainChat,body:'Intruder'}));
});
test('main lookup and blocks: lookup returns public alias/avatar only; account-wide blocks apply to both inboxes',async()=>{
 const find=alias=>as(users[0],async()=>(await db.query('select public.lay_find_main_profile($1) data',[alias])).rows[0].data);
 assert.deepEqual(Object.keys(await find(bob.spaces.public.profile.alias)).sort(),['alias','avatar']);assert.equal(await find(bob.spaces.anonymous.profile.alias),null);
 await cmd(users[0],'public',{type:'block',alias:bob.spaces.public.profile.alias});
 assert.equal(await find(bob.spaces.public.profile.alias),null);assert.equal((await snap(users[0])).spaces.public.chats.length,0);assert.equal((await snap(users[0],'anonymous')).spaces.anonymous.chats.length,0);
 await assert.rejects(cmd(users[1],'anonymous',{type:'message',chatId:threadChat,body:'Blocked'}));
});
after(()=>db.close());
