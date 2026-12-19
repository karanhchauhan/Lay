import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AniListClient, AniListError, projectAnimePage, aniListUsername, compareAnimeLibraries, animeDashboard, ANILIST_TTL } from '../src/anilist.ts';
const entry=(id,kind='ANIME',extra={})=>({private:false,status:'COMPLETED',score:80,media:{id,type:kind,isAdult:false,title:{userPreferred:'Story '+id}},...extra});
const page=(items,next=false)=>({data:{User:{name:'test'},Page:{pageInfo:{hasNextPage:next},mediaList:items}}});
const library=(ids,extra={})=>({source:'anilist-public',items:ids.map(id=>({id:'anime:'+id,title:'Story '+id,kind:'ANIME'})),observedAt:1000,expiresAt:1000+ANILIST_TTL,partial:false,checked:ids.length,...extra});
test('AniList projection: accepts liked works only, strips identities/history/notes and rejects private/adult/unrated/unstarted entries',()=>{
 const valid=entry(1);valid.accountId='private';valid.media.location={latitude:1};valid.notes='private note';valid.progress=42;
 const p=projectAnimePage(page([valid,entry(2,'ANIME',{private:true}),entry(3,'ANIME',{score:0}),entry(4,'ANIME',{status:'PLANNING'}),entry(5,'ANIME',{media:{id:5,type:'ANIME',isAdult:true,title:{userPreferred:'Adult'}}})]));
 assert.deepEqual(p.items,[{id:'anilist:ANIME:1',title:'Story 1',kind:'ANIME'}]);
 assert.doesNotMatch(JSON.stringify(p),/accountId|latitude|notes|progress|private note/);
 assert.throws(()=>projectAnimePage({data:{User:null}}),AniListError);
 assert.throws(()=>projectAnimePage(page(Array(51).fill(valid))),AniListError);
 for(const input of ['http://example.com','fixture@example.test','{query}','a'])assert.throws(()=>aniListUsername(input));
});
test('AniList comparison: expired/partial data cannot produce a percentage and missing manga does not count as zero',()=>{
 const a=library([1,2,3,4,5]),b=library([1,2,3,6,7]);
 assert.equal(compareAnimeLibraries(a,b,1001).score,43);
 assert.equal(compareAnimeLibraries(a,b,1001).rows[1].score,null);
 assert.equal(compareAnimeLibraries(a,{...b,partial:true},1001).score,null);
 assert.throws(()=>compareAnimeLibraries(a,b,a.expiresAt));
 assert.throws(()=>compareAnimeLibraries({...a,observedAt:2000},b,1001));
});
test('AniList client: requests are bounded, paged, abortable and use only the official endpoint without tokens',async()=>{
 let calls=[];let clock=1000;
 const client=new AniListClient(async(url,init)=>{calls.push({url,init});const {variables:v}=JSON.parse(init.body);return Response.json(page([entry(v.page,v.type)],true));},()=>clock,async(ms,signal)=>{signal.throwIfAborted();clock+=ms;});
 const result=await client.readLibrary('test-user',new AbortController().signal);
 assert.equal(calls.length,4);assert.equal(result.partial,true);assert.equal(result.items.length,4);
 for(const {url,init} of calls){assert.equal(url,'https://graphql.anilist.co');assert.equal(init.headers.Authorization,undefined);assert.doesNotMatch(init.body,/access_token|refresh_token|notes|progress|startedAt|completedAt/);}
 assert.ok(clock>=7300);const cancelled=new AbortController();cancelled.abort();await assert.rejects(client.readLibrary('test-user',cancelled.signal));assert.equal(calls.length,4);
});
test('AniList client: honors rate cooldown without replay, and sanitizes unavailable responses',async()=>{
 let clock=1000,calls=0;
 const limited=new AniListClient(async()=>{calls++;return new Response('',{status:429,headers:{'Retry-After':'120','X-RateLimit-Reset':'180'}});},()=>clock);
 await assert.rejects(limited.readLibrary('test-user',new AbortController().signal),e=>e.kind==='rate-limited'&&e.retryAt===180000);
 await assert.rejects(limited.readLibrary('test-user',new AbortController().signal));assert.equal(calls,1);
 const broken=new AniListClient(async()=>new Response('private server diagnostics',{status:503}));
 await assert.rejects(broken.readLibrary('test-user',new AbortController().signal),e=>e.kind==='unavailable'&&!e.message.includes('diagnostics'));
});
test('AniList dashboard: bounded public counts and distinct liked genres exclude private, adult and arbitrary metadata',async()=>{
 const a=entry(1);a.media.genres=['Comedy','Comedy','Slice of Life','private_note'];
 const unscored=entry(2,'ANIME',{status:'CURRENT',score:0});
 const hidden=entry(3,'ANIME',{private:true});hidden.media.genres=['Horror'];
 const client=new AniListClient(async(url,init)=>{const type=JSON.parse(init.body).variables.type;return Response.json(page(type==='ANIME'?[a,a,unscored,hidden]:[]));},()=>1000,async()=>{});
 const result=await client.readLibrary('test-user',new AbortController().signal),dashboard=animeDashboard(result,1001);
 assert.deepEqual(dashboard[0],{kind:'ANIME',liked:1,loaded:2,completed:1,inProgress:1,genres:[{label:'Comedy',count:1},{label:'Slice of Life',count:1}],partial:false});
 assert.doesNotMatch(JSON.stringify(result),/private_note|notes|accountId|progress|token|Horror/);
 assert.throws(()=>animeDashboard(result,result.expiresAt));
 const other={...result,items:[{...result.items[0],id:'different'}]};const compared=compareAnimeLibraries(result,other,1001);
 assert.deepEqual(compared.sharedGenres,['Comedy','Slice of Life']);assert.equal(compared.score,null);
});
