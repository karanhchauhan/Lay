const CALLBACK='https://lay-project.example.invalid/functions/v1/anilist-oauth/callback';
export function validateAniListHandoff(payload:unknown,receivedAt:number){
 const p=payload as {authorizationUrl?:unknown;state?:unknown;expiresAt?:unknown}|null;
 const unavailable=()=>new Error('The connection link is unavailable.');
 if(typeof p?.authorizationUrl!=='string'||typeof p.state!=='string'||!/^[a-f0-9]{64}$/.test(p.state)||!Number.isSafeInteger(p.expiresAt))throw unavailable();
 let url:URL;try{url=new URL(p.authorizationUrl);}catch{throw unavailable();}
 const expected={client_id:'00000',redirect_uri:CALLBACK,response_type:'code',state:p.state};
 if(url.origin!=='https://anilist.co'||url.pathname!=='/api/v2/oauth/authorize'||url.username||url.password||url.hash||[...url.searchParams.keys()].length!==4)throw unavailable();
 for(const [name,value] of Object.entries(expected))if(url.searchParams.getAll(name).length!==1||url.searchParams.get(name)!==value)throw unavailable();
 const remaining=Number(p.expiresAt)-receivedAt;
 // Server/device clocks need not match to the millisecond. Backend expiry is authoritative;
 // tolerate small skew, while the in-memory client proof never outlives ten local minutes.
 if(remaining<=0||remaining>720000)throw unavailable();
 return {authorizationUrl:url.toString(),state:p.state,expiresAt:receivedAt+Math.min(remaining,600000)};
}
