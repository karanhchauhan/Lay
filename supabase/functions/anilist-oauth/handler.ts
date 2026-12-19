import {hash,nonce,seal,unseal} from './crypto.ts';
import {projectAnimePage,projectOwnerTopTitles,richAnimeDashboard,ANILIST_DASHBOARD_QUERY,ANILIST_TTL,type AnimeLibrary,type AnimePick,type OwnerTopTitle} from '../../../src/anilist.ts';
import {projectStoryMetrics,aggregateStoryMetrics,type StoryRecord} from '../../../src/animeStats.ts';

export type Environment={url:string;serviceKey:string;clientSecret:string};
type Fetcher=typeof fetch;
class Failure extends Error{status:number;retryAt?:number;constructor(status:number,message:string,retryAt?:number){super(message);this.status=status;this.retryAt=retryAt;}}
const CALLBACK='https://lay-project.example.invalid/functions/v1/anilist-oauth/callback';
const APP_RETURN='lay-dev://anilist-return'; // No code, token, state, owner or verifier in this link.
const ORIGINS=['http://localhost:8081','http://127.0.0.1:8081'];
const safeNonce=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const encoder=new TextEncoder();
export function makeAniListHandler(env:Environment,fetcher:Fetcher=fetch,now=Date.now,pause=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))){
 async function request(url:string,init:RequestInit){
  const response=await fetcher(url,{...init,signal:AbortSignal.timeout(12_000),redirect:'error',cache:'no-store'});
  return response;
 }
 async function rpc(op:string,owner:string|null=null,state:string|null=null,challenge:string|null=null,cipher:string|null=null,expiry:string|null=null):Promise<Record<string,unknown>>{
  const response=await request(env.url+'/rest/v1/rpc/lay_anilist_backend',{method:'POST',headers:{apikey:env.serviceKey,Authorization:'Bearer '+env.serviceKey,'Content-Type':'application/json'},body:JSON.stringify({p_op:op,p_owner:owner,p_state:state,p_challenge:challenge,p_cipher:cipher,p_expiry:expiry})});
  if(!response.ok){const error=await response.json().catch(()=>({}));if(typeof error?.message==='string'&&error.message.includes('cooldown'))throw new Failure(429,'Please wait before trying again.',now()+60_000);if(error?.message==='Reconnect AniList')throw new Failure(409,'Reconnect AniList to read your dashboard.');throw new Failure(400,'That authorization is unavailable or expired. Start again.');}
  return await response.json();
 }
 async function gql(query:string,token:string,variables:Record<string,unknown>={},owner?:string){
  const response=await request('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',Authorization:'Bearer '+token},body:JSON.stringify({query,variables})});
  if(response.status===429){const sec=Number(response.headers.get('Retry-After')),reset=Number(response.headers.get('X-RateLimit-Reset'))*1000,retryAt=Math.min(now()+86_400_000,Math.max(now()+Math.max(60,Number.isFinite(sec)?sec:60)*1000,Number.isFinite(reset)?reset:0));if(owner)await rpc('cooldown',owner,null,null,null,new Date(retryAt).toISOString());throw new Failure(429,'AniList needs a pause. Try after the cooldown.',retryAt);}
  if([401,403].includes(response.status)){if(owner)await rpc('disconnect',owner);throw new Failure(409,'AniList authorization expired or was removed. Reconnect your account.');}
  if(!response.ok)throw new Failure(503,'AniList is unavailable. Please try later.');
  const raw=await response.text();if(raw.length>256000)throw new Failure(503,'AniList returned an unavailable snapshot.');
  const payload=JSON.parse(raw);if(payload.errors)throw new Failure(503,'AniList could not read this snapshot.');
  return {payload,remaining:response.headers.get('X-RateLimit-Remaining')};
 }
 async function dashboard(owner:string,token:string,id:number){
  const query=ANILIST_DASHBOARD_QUERY.replace('User(name:$name){name}','').replace('$name:String!','$id:Int!').replace('userName:$name','userId:$id');
  const items=new Map<string,AnimePick>(),records=new Map<string,StoryRecord>(),entries=new Map<string,{id:string;kind:'ANIME'|'MANGA';status:string}>(),topTitles=new Map<string,OwnerTopTitle>();let partial=false,calls=0,checked=0;
  for(const type of ['ANIME','MANGA'] as const)for(let page=1;page<=2;page++){
   if(calls++)await pause(2100);
   const {payload,remaining}=await gql(query,token,{id,type,page},owner);
   // This parser label is internal, never a provider username/identity or ownership assertion.
   const projected=projectAnimePage({data:{...payload.data,User:{name:'owner-only'}}});
   for(const entry of projected.entries)if(entry.kind===type)entries.set(entry.id,entry);
   for(const pick of projected.items)if(pick.kind===type)items.set(pick.id,pick);
   for(const title of projectOwnerTopTitles(payload))if(title.kind===type)topTitles.set(`${type}:${title.id}`,title);
   for(const record of projectStoryMetrics(payload))if(record.kind===type)records.set(record.id,record);
   checked+=projected.checked;if(page===2&&projected.hasNext)partial=true;
   if(remaining==='0'){const retry=now()+60_000;await rpc('cooldown',owner,null,null,null,new Date(retry).toISOString());throw new Failure(429,'AniList needs a pause. Try after the cooldown.',retry);}
   if(!projected.hasNext)break;
  }
  const observedAt=now();
  const library:AnimeLibrary={source:'anilist-public',items:[...items.values()],partial,checked,observedAt,expiresAt:observedAt+ANILIST_TTL,
   summary:(['ANIME','MANGA'] as const).map(kind=>{const rows=[...entries.values()].filter(e=>e.kind===kind);return {kind,loaded:rows.length,completed:rows.filter(e=>e.status==='COMPLETED').length,inProgress:rows.filter(e=>['CURRENT','REPEATING'].includes(e.status)).length,metrics:aggregateStoryMetrics([...records.values()],kind)};})};
  return {source:'anilist-connected',rows:richAnimeDashboard(library,observedAt).map(row=>({...row,topTitles:[...topTitles.values()].filter(item=>item.kind===row.kind).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title)).slice(0,10).map(({title,coverUrl})=>({title,coverUrl}))})),observedAt,expiresAt:library.expiresAt};
 }
 return async function handler(req:Request):Promise<Response>{
  const origin=req.headers.get('Origin'),headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',Vary:'Origin'};
  if(origin&&!ORIGINS.includes(origin))return new Response(JSON.stringify({message:'Origin unavailable.'}),{status:403,headers});
  if(origin){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='authorization,apikey,content-type,x-client-info';headers['Access-Control-Allow-Methods']='POST,GET,OPTIONS';}
  const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  const path=new URL(req.url).pathname.replace(/^\/functions\/v1/,'');
  if(req.method==='GET'&&path==='/anilist-oauth')return json({service:'lay-anilist-oauth',version:2,revision:'2026-10-15-owner-titles'});
  if(!['/anilist-oauth','/anilist-oauth/callback'].includes(path))return json({message:'Not found.'},404);
  try{
   if(env.url!=='https://lay-project.example.invalid'||!env.serviceKey||env.clientSecret.length<24)throw new Failure(503,'AniList server setup is incomplete. No account connection was made.');
   if(path.endsWith('/callback')){
    if(req.method!=='GET')return json({message:'Method unavailable.'},405);
    const params=new URL(req.url).searchParams,state=params.get('state'),code=params.get('code');
    if(params.getAll('state').length!==1||!safeNonce(state)||params.getAll('code').length>1)throw new Failure(400,'Invalid authorization. Return to Lay and start again.');
    const stateHash=await hash(state),claimed=await rpc('claim',null,stateHash),owner=claimed.owner;
    if(typeof owner!=='string')throw new Failure(400,'Invalid authorization.');
    try{
     if(params.has('error')||!code||code.length>8192||!/^[-a-zA-Z0-9._~]+$/.test(code))throw new Failure(400,'AniList authorization was not completed.');
     const response=await request('https://anilist.co/api/v2/oauth/token',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({grant_type:'authorization_code',client_id:'00000',client_secret:env.clientSecret,redirect_uri:CALLBACK,code})});
     if(!response.ok)throw new Failure(400,'AniList could not complete login. Return to Lay and start again.');
     const result=await response.json(),token=result.access_token,seconds=result.expires_in;
     if(typeof token!=='string'||!/^[-a-zA-Z0-9._~]{20,8192}$/.test(token)||!Number.isSafeInteger(seconds)||seconds<=0||seconds>366*86400||String(result.token_type).toLowerCase()!=='bearer')throw new Failure(503,'AniList authorization is unavailable.');
     const {payload}=await gql('query LayAuthorizedOwner { Viewer { id } }',token),id=payload.data?.Viewer?.id;
     if(!Number.isSafeInteger(id)||id<=0||id>2147483647)throw new Failure(503,'AniList authorization is unavailable.');
     const expiry=new Date(now()+seconds*1000).toISOString(),cipher=await seal(env.clientSecret,owner,{token,id});
     await rpc('receive',owner,stateHash,null,cipher,expiry);
     return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Return to lay</title><style>body{font-family:system-ui,sans-serif;background:#f7f1fc;color:#29183d;min-height:100vh;display:grid;place-items:center;margin:0;padding:24px}main{max-width:380px;background:#fff;border-radius:24px;padding:28px;box-shadow:0 12px 40px #32154818}a{display:block;background:#4d286b;color:white;text-align:center;padding:15px;border-radius:15px;text-decoration:none;font-weight:700}p{line-height:1.5}</style></head><body><main><h1>AniList approved</h1><p>Return to the same lay app and tap Finish connection. Your login stays private.</p><a href="${APP_RETURN}">Return to lay</a><p>If the app doesn’t open, switch back to it manually. Keep this page private.</p></main><script>if(/Android|iPhone|iPad/i.test(navigator.userAgent)){setTimeout(()=>{location.href='${APP_RETURN}'},600)}</script></body></html>`,{status:200,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY'}});
    }catch(e){await rpc('fail',owner,stateHash).catch(()=>{});throw e;}
   }
   if(req.method!=='POST')return json({message:'Method unavailable.'},405);
   const bearer=req.headers.get('Authorization')??'';if(!/^Bearer [^\s]{20,8192}$/.test(bearer))throw new Failure(401,'Sign into Lay first.');
   const response=await request(env.url+'/auth/v1/user',{headers:{apikey:env.serviceKey,Authorization:bearer}});
   if(!response.ok)throw new Failure(401,'Your Lay session expired. Sign in again.');
   const user=await response.json(),owner=user.id;if(typeof owner!=='string'||!/^[a-f0-9-]{36}$/i.test(owner))throw new Failure(401,'Sign into Lay first.');
   const raw=await req.text();if(encoder.encode(raw).length>4096)throw new Failure(400,'Invalid request.');const body=JSON.parse(raw);
   if(body?.action==='status')return json(await rpc('status',owner));
   if(body?.action==='start'){
    if(!safeNonce(body.challenge))throw new Failure(400,'Invalid authorization proof.');
    const state=nonce();await rpc('begin',owner,await hash(state),body.challenge);
    const url=new URL('https://anilist.co/api/v2/oauth/authorize');url.searchParams.set('client_id','00000');url.searchParams.set('redirect_uri',CALLBACK);url.searchParams.set('response_type','code');url.searchParams.set('state',state);
    return json({authorizationUrl:url.toString(),state,expiresAt:now()+600000});
   }
   if(body?.action==='finish'){
    if(!safeNonce(body.state)||!safeNonce(body.verifier))throw new Failure(400,'Invalid authorization proof.');
    return json(await rpc('finish',owner,await hash(body.state),await hash(body.verifier)));
   }
   if(body?.action==='disconnect')return json(await rpc('disconnect',owner));
   if(body?.action==='dashboard'){
    const stored=await rpc('read',owner);if(typeof stored.ciphertext!=='string')throw new Failure(409,'Reconnect AniList.');
    let secret:unknown;try{secret=await unseal(env.clientSecret,owner,stored.ciphertext);}catch{throw new Failure(409,'Reconnect AniList after the server key change.');}
    const value=secret as {token?:unknown;id?:unknown};if(typeof value?.token!=='string'||!Number.isSafeInteger(value.id)||Number(value.id)<=0)throw new Failure(409,'Reconnect AniList.');
    return json(await dashboard(owner,value.token,Number(value.id)));
   }
   throw new Failure(400,'Unknown provider action.');
  }catch(e){return e instanceof Failure?json({message:e.message,...(e.retryAt?{retryAt:e.retryAt}:{})},e.status):json({message:'AniList connection is unavailable. Please try later.'},503);}
 };
}
