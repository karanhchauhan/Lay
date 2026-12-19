import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {THREAD_THEMES,threadIdentityChoices} from '../src/threadsIdentity.ts';

const db=new PGlite(),users=Array.from({length:3},()=>randomUUID());
await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,last_sign_in_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
for(const id of users)await db.query('insert into auth.users(id) values($1)',[id]);
for(const file of ['202610110001_lay_core.sql','202610110002_topics_avatars.sql','202610120003_identity_contexts.sql','202610120004_anime_topic.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
async function as(id,fn){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id??'']);await db.exec('set role '+(id?'authenticated':'anon'));try{return await fn();}finally{await db.exec('reset role');}}
const snap=id=>as(id,async()=>(await db.query("select public.lay_snapshot('anonymous') data")).rows[0].data);
const status=id=>as(id,async()=>(await db.query('select public.lay_thread_identity_status() can_choose')).rows[0].can_choose);
const choose=(id,alias,avatar)=>as(id,async()=>(await db.query('select public.lay_choose_threads_identity($1,$2) data',[alias,avatar])).rows[0].data);
const original=(await snap(users[0])).spaces.anonymous.profile;
await db.exec(await readFile(new URL('../supabase/migrations/202610130006_threads_identity_choice.sql',import.meta.url),'utf8'));

test('Threads identity themes offer original generic names without provider or public-account data',()=>{
 for(const theme of THREAD_THEMES){const choices=threadIdentityChoices(theme,'0123456789abcdef0123456789abcdef');assert.equal(choices.length,3);for(const choice of choices){assert.match(choice.alias,/^[a-z]+\.[a-z]+\.[a-f0-9]{2}$/);assert.doesNotMatch(choice.alias,/naruto|weeknd|spotify|anilist/);}}
 assert.throws(()=>threadIdentityChoices(THREAD_THEMES[0],'not-random'));
});
test('old Threads identities are preserved; only new untouched accounts may choose once',async()=>{
 assert.deepEqual((await snap(users[0])).spaces.anonymous.profile,original);
 assert.equal(await status(users[0]),false);
 await assert.rejects(choose(users[0],'quiet.echo.a1','moon'));
 assert.equal(await status(users[1]),true);
 await assert.rejects(choose(users[1],'kakashi.sensei.07','moon'));
 await assert.rejects(choose(users[1],'quiet.echo.a1','unknown'));
 const result=await choose(users[1],'quiet.echo.a1','moon');
 assert.equal(result.spaces.anonymous.profile.alias,'quiet.echo.a1');
 assert.equal(result.spaces.anonymous.profile.avatar,'moon');
 assert.equal(await status(users[1]),false);
 assert.equal((await choose(users[1],'quiet.echo.a1','moon')).spaces.anonymous.profile.alias,'quiet.echo.a1');
 await assert.rejects(choose(users[1],'moss.fern.a2','leaf'));
 assert.equal((await snap(users[0])).spaces.anonymous.profile.alias,original.alias);
});
test('participation closes choice and anonymous clients cannot invoke identity functions',async()=>{
 await snap(users[2]);
 await as(users[2],()=>db.query("select public.lay_command('anonymous',$1::jsonb,$2)",[JSON.stringify({type:'post',community:'after hours',title:'First thought',body:'Hello'}),randomUUID()]));
 assert.equal(await status(users[2]),false);
 await assert.rejects(choose(users[2],'paper.story.a3','star'));
 await assert.rejects(status(null));
 await assert.rejects(choose(null,'paper.story.a3','star'));
 await assert.rejects(as(users[1],()=>db.query("select threads_chosen from lay_private.profiles")));
});
after(()=>db.close());
