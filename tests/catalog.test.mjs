import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AVATARS, TOPICS } from '../src/catalog.ts';
import { createSocialState, transition, visiblePosts } from '../src/social.ts';
test('catalog: distinct avatars and broad contextual discussion topics',()=>{
 assert.equal(new Set(AVATARS).size,12);
 for(const id of ['screen time','politics','internet culture','gaming','everyday life','on repeat']) assert.ok(TOPICS.some(t=>t.id===id&&t.detail&&t.prompt));
 let s=createSocialState(1000);
 for(const avatar of AVATARS){const r=transition(s,{type:'profile',alias:'my.persona',bio:'Hello',avatar},1000);assert.equal(r.error,undefined);s=r.state;}
 assert.ok(transition(s,{type:'profile',alias:'my.persona',bio:'',avatar:'invalid'},1000).error);
});
test('threads: topic, time, saved and discussion filters compose without changing persona',()=>{
 const now=1_800_000_000_000; const s=createSocialState(now),a=s.spaces.anonymous;
 a.posts[0].community='politics';a.posts[1].community='politics';a.posts[0].createdAt=now-2*86400000;
 a.saved=[a.posts[1].id];assert.deepEqual(visiblePosts(s,{community:'politics',since:now-86400000,savedOnly:true}).map(p=>p.id),[a.posts[1].id]);
 a.posts[1].replies.push({...a.posts[1].replies[0],id:'second'});
 assert.equal(visiblePosts(s,{sort:'discussed'})[0].id,a.posts[1].id);
 s.blocked.push(a.posts[1].alias);assert.equal(visiblePosts(s,{community:'politics',since:now-86400000}).length,0);
});
