import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {projectStoryMetrics,aggregateStoryMetrics,storyProgressValues} from '../src/animeStats.ts';
import {AniListClient,richAnimeDashboard,ANILIST_QUERY,ANILIST_DASHBOARD_QUERY} from '../src/anilist.ts';
import {storyDashboardPreview} from '../src/storyDashboardModel.ts';
import {ANILIST_CLIENT_ID} from '../src/providerConfig.ts';
const entry=(id,type='ANIME',extra={})=>({private:false,status:'COMPLETED',score:80,progress:12,progressVolumes:2,
 media:{id,type,isAdult:false,duration:type==='ANIME'?24:null,format:type==='ANIME'?'TV':'MANGA',countryOfOrigin:'JP',title:{userPreferred:'Story '+id}},...extra});
const page=(rows,next=false)=>({data:{User:{name:'fictional'},Page:{pageInfo:{hasNextPage:next},mediaList:rows}}});

test('story stats projection discards private/adult entries and unknown fields, normalizes metadata and deduplicates',()=>{
 const raw=entry(1);Object.assign(raw,{notes:'do not retain',startedAt:'private date',accountId:'secret',repeat:5});
 const records=projectStoryMetrics(page([raw,raw,entry(2,'ANIME',{private:true}),entry(3,'ANIME',{private:undefined}),entry(4,'ANIME',{media:{...raw.media,id:4,isAdult:true}}),null,entry(5,'ANIME',{status:'BOGUS'})]));
 assert.equal(records.length,1);assert.deepEqual(records[0],{id:'anilist:ANIME:1',kind:'ANIME',status:'COMPLETED',score:80,units:12,volumes:2,duration:24,format:'TV',origin:'JP'});
 assert.doesNotMatch(JSON.stringify(records),/notes|startedAt|accountId|repeat|private date|secret/);
 assert.deepEqual(projectStoryMetrics(page(Array(51).fill(raw))),[]);
});
test('watch hours estimate uses logged progress and known duration only, never completion counts or rewatch guesses',()=>{
 const a=entry(1),b=entry(2,'ANIME',{progress:6,media:{...a.media,id:2,duration:20}}),c=entry(3,'ANIME',{progress:3,repeat:100,media:{...a.media,id:3,duration:null}});
 const stats=aggregateStoryMetrics(projectStoryMetrics(page([a,b,c,a,entry(4,'ANIME',{status:'PLANNING',progress:900,score:100})])),'ANIME');
 assert.equal(stats.episodes,21);assert.equal(stats.watchMinutes,408);assert.equal(stats.episodesWithoutDuration,3);
 assert.equal(stats.planned,1);assert.equal(stats.ratedTitles,3);assert.equal(stats.averageRating,null);
 assert.equal(storyProgressValues(stats,4).watchMinutes,408);
});
test('missing, negative, fractional and out-of-range counters do not become fabricated hours/chapters/volumes',()=>{
 for(const value of [null,undefined,-1,1.5,100001,Infinity,NaN,'12']){
  const records=projectStoryMetrics(page([entry(1,'MANGA',{progress:value,progressVolumes:value})]));
  assert.equal(records[0].units,null);assert.equal(records[0].volumes,null);
  const stats=aggregateStoryMetrics(records,'MANGA');assert.equal(stats.unknownProgressTitles,1);assert.equal(stats.unknownVolumeTitles,1);
  assert.equal(storyProgressValues(stats,1).chapters,null);assert.equal(storyProgressValues(stats,1).volumes,null);
 }
 const a=entry(1),missingRuntime=aggregateStoryMetrics(projectStoryMetrics(page([entry(1,'ANIME',{media:{...a.media,duration:null}})])),'ANIME');
 assert.equal(storyProgressValues(missingRuntime,1).episodes,12);assert.equal(storyProgressValues(missingRuntime,1).watchMinutes,null);
 const zero=aggregateStoryMetrics(projectStoryMetrics(page([entry(1,'MANGA',{progress:0,progressVolumes:0})])),'MANGA');
 assert.equal(storyProgressValues(zero,1).chapters,0);assert.equal(storyProgressValues(zero,1).volumes,0);
});
test('manga origin breakdown excludes novels and does not invent Webtoon or reading-hour classifications',()=>{
 const rows=['JP','KR','CN','TW','US'].map((origin,i)=>{const row=entry(i+1,'MANGA');row.media.countryOfOrigin=origin;return row;});
 const novel=entry(6,'MANGA');novel.media.format='NOVEL';novel.media.countryOfOrigin='KR';rows.push(novel);
 const stats=aggregateStoryMetrics(projectStoryMetrics(page(rows)),'MANGA');
 assert.equal(stats.chapters,72);assert.equal(stats.volumes,12);
 assert.deepEqual(stats.origins.map(x=>x.count),[1,1,1,1,1]);assert.ok(stats.origins.some(x=>x.label==='Manhwa · Korea'));
 assert.equal(stats.formats.find(x=>x.label==='Novels').count,1);assert.equal(stats.watchMinutes,0);
 assert.doesNotMatch(JSON.stringify(stats),/webtoon|readHours/i);
});
test('average rating requires five actual ratings, ignores unscored/planned entries and is not a taste score',()=>{
 const rows=[60,70,80,90,100].map((score,i)=>entry(i+1,'ANIME',{score}));
 rows.push(entry(6,'ANIME',{score:0}),entry(7,'ANIME',{score:100,status:'PLANNING'}));
 const stats=aggregateStoryMetrics(projectStoryMetrics(page(rows)),'ANIME');assert.equal(stats.averageRating,80);assert.equal(stats.ratedTitles,5);
 assert.equal(aggregateStoryMetrics(projectStoryMetrics(page(rows.slice(1))),'ANIME').averageRating,null);
});
test('dashboard requests extra counters only after explicit read; returned data has aggregates but no per-title progress or identity',async()=>{
 assert.doesNotMatch(ANILIST_QUERY,/progress|duration|countryOfOrigin/);assert.match(ANILIST_DASHBOARD_QUERY,/progress progressVolumes/);
 let calls=[];
 const client=new AniListClient(async(url,init)=>{calls.push(JSON.parse(init.body));const type=calls.at(-1).variables.type;return Response.json(page([entry(1,type),entry(2,type,{private:true})]));},()=>1000,async()=>{});
 const result=await client.readDashboard('fictional-user',new AbortController().signal),rows=richAnimeDashboard(result,1001);
 assert.equal(calls.length,2);assert.equal(rows[0].loaded,1);assert.equal(rows[0].metrics.watchMinutes,288);assert.equal(rows[1].metrics.chapters,12);
 assert.doesNotMatch(JSON.stringify(result),/progress|progressVolumes|duration|accountId|username|notes|token/);
 assert.throws(()=>richAnimeDashboard(result,result.expiresAt));
});
test('dashboard retains paging cap, rate cooldown, cancellation and sanitized unavailable states',async()=>{
 let count=0;const client=new AniListClient(async(url,init)=>{count++;const type=JSON.parse(init.body).variables.type;return Response.json(page([entry(1,type)],true));},()=>1000,async()=>{});
 const result=await client.readDashboard('fictional-user',new AbortController().signal);assert.equal(count,4);assert.equal(result.partial,true);assert.equal(result.summary[0].metrics.episodes,12);
 const cancelled=new AbortController();cancelled.abort();await assert.rejects(client.readDashboard('fictional-user',cancelled.signal));assert.equal(count,4);
 let limitedCalls=0;const limited=new AniListClient(async()=>{limitedCalls++;return new Response('',{status:429,headers:{'Retry-After':'120'}});},()=>1000);
 for(let i=0;i<2;i++)await assert.rejects(limited.readDashboard('fictional-user',new AbortController().signal),e=>e.kind==='rate-limited');assert.equal(limitedCalls,1);
 for(const status of [401,403,404,503]){const unavailable=new AniListClient(async()=>new Response('private diagnostics',{status}),()=>1000);await assert.rejects(unavailable.readDashboard('fictional-user',new AbortController().signal),e=>!e.message.includes('diagnostics'));}
});
test('dashboard sample is separate, counts reconcile, and received public Client ID never enables OAuth',async()=>{
 assert.equal(ANILIST_CLIENT_ID,'00000');
 for(const row of storyDashboardPreview()){assert.equal(row.loaded,row.completed+row.inProgress+row.metrics.paused+row.metrics.planned+row.metrics.dropped);assert.ok(row.genres.every(g=>g.count<=row.liked));}
 const ui=await readFile(new URL('../src/AniListStoryAtlas.tsx',import.meta.url),'utf8');
 assert.match(ui,/Fictional stats/);assert.match(ui,/sample\?storyDashboardPreview\(\)/);assert.match(ui,/aniListConnection\('dashboard',controller.signal\)/);
 assert.match(ui,/request.current\?\.abort/);assert.match(ui,/snapshot.expiresAt<=now/);assert.match(ui,/visibilitychange/);
 const setup=await readFile(new URL('../src/AniListConnect.tsx',import.meta.url),'utf8');assert.match(setup,/Finish connection/);
});
