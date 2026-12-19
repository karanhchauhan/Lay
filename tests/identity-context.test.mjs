import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAppState,appTransition,personaForRoute,matchesRoute} from '../src/identityContext.ts';
import {visibleChats} from '../src/social.ts';
test('route identities: main is default, Threads identity remains stable across visits and inboxes stay separate',()=>{
 let s=createAppState(1000,'12345678-1234-1234-1234-123456789000');
 const alias=s.spaces.anonymous.profile.alias,avatar=s.spaces.anonymous.profile.avatar;
 assert.equal(s.active,'public');assert.equal(personaForRoute('profile'),'public');assert.equal(personaForRoute('chats'),'public');
 for(const route of ['threads','chats','threads','profile','threads','map']){
  const next=appTransition(s,{type:'switch',persona:personaForRoute(route)},1001);assert.equal(next.error,undefined);s=next.state;
  assert.equal(matchesRoute(s,route),true);assert.equal(s.spaces.anonymous.profile.alias,alias);assert.equal(s.spaces.anonymous.profile.avatar,avatar);
  assert.ok(visibleChats(s).every(chat=>s.active==='public'?['blue.dawn','amber.sky'].includes(chat.alias):['moss.radio','little.comet'].includes(chat.alias)));
 }
 assert.ok(appTransition(s,{type:'post',community:'after hours',title:'Hello',body:'Main cannot post'},1002).error);
 s=appTransition(s,{type:'switch',persona:'anonymous'},1003).state;
 assert.ok(appTransition(s,{type:'profile',alias:'new.name',bio:'',avatar:'star'},1004).error);
});
test('demo requests: main username cannot start a Threads chat; outgoing requests cannot self-accept',()=>{
 let s=createAppState(1000,'abcdef00-1234-1234-1234-123456789000');
 assert.ok(appTransition(s,{type:'request-chat',alias:'little.comet',intro:'Hello'},1001).error);
 s=appTransition(s,{type:'request-chat',alias:'river.days',intro:'Hello'},1002).state;
 const chat=s.spaces.public.chats.find(c=>c.alias==='river.days');assert.equal(chat.status,'outgoing');
 assert.ok(appTransition(s,{type:'accept',chatId:chat.id},1003).error);
 assert.ok(appTransition(s,{type:'message',chatId:chat.id,body:'Again',offline:false},1004).error);
 s=appTransition(s,{type:'switch',persona:'anonymous'},1005).state;
 assert.ok(appTransition(s,{type:'request-chat',alias:'river.days',intro:'Hello'},1006).error);
 assert.ok(appTransition(s,{type:'message',chatId:chat.id,body:'Wrong inbox',offline:false},1007).error);
});
