import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateAniListHandoff} from '../src/anilistHandoff.ts';
const state='a'.repeat(64),now=1000000,callback='https://lay-project.example.invalid/functions/v1/anilist-oauth/callback';
const url=new URL('https://anilist.co/api/v2/oauth/authorize');for(const [key,value] of Object.entries({client_id:'00000',redirect_uri:callback,response_type:'code',state}))url.searchParams.set(key,value);
const payload={authorizationUrl:url.toString(),state,expiresAt:now+600000};
test('AniList handoff accepts sub-second/small clock skew but caps the client proof at ten minutes',()=>{
 for(const skew of [-1000,0,250,1500,60000]){const value=validateAniListHandoff({...payload,expiresAt:payload.expiresAt+skew},now);assert.ok(value.expiresAt<=now+600000);assert.equal(value.state,state);}
 for(const expiresAt of [now,now-1,now+720001,Infinity,'later'])assert.throws(()=>validateAniListHandoff({...payload,expiresAt},now));
});
test('AniList handoff pins provider/app/callback/state and rejects URL credentials, fragments, duplicate/extra parameters',()=>{
 const mutate=fn=>{const u=new URL(url);fn(u);return {...payload,authorizationUrl:u.toString()};};
 for(const bad of [mutate(u=>u.hostname='evil.example'),mutate(u=>u.protocol='http:'),mutate(u=>u.username='secret'),mutate(u=>u.hash='token'),mutate(u=>u.searchParams.set('redirect_uri','https://evil.example')),mutate(u=>u.searchParams.set('client_id','wrong')),mutate(u=>u.searchParams.set('response_type','token')),mutate(u=>u.searchParams.append('state',state)),mutate(u=>u.searchParams.set('state','b'.repeat(64))),mutate(u=>u.searchParams.set('extra','value'))])assert.throws(()=>validateAniListHandoff(bad,now));
});
