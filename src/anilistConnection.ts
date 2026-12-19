import {digestStringAsync,CryptoDigestAlgorithm,randomUUID} from 'expo-crypto';
import {backend} from './backend';
import {projectConnectedAnime} from './connectedAnimeData';
import {validateAniListHandoff} from './anilistHandoff';
// A short-lived handoff proof survives opening the OS browser, but never goes to storage or React state.
let pending:{owner:string;state:string;verifier:string;expiresAt:number}|null=null;
export function clearAniListHandshake(){pending=null;}
export class AniListConnectionError extends Error{constructor(message:string,public retryAt?:number){super(message);}}
export async function aniListConnection(action:'status'|'start'|'finish'|'disconnect'|'dashboard',signal?:AbortSignal):Promise<any>{
 if(!backend)throw new AniListConnectionError('Sign into Lay first.');
 const {data}=await backend.auth.getSession(),owner=data.session?.user.id;
 if(!owner){clearAniListHandshake();throw new AniListConnectionError('Sign into Lay first.');}
 if(pending&&(pending.owner!==owner||pending.expiresAt<=Date.now()))clearAniListHandshake();
 let body:Record<string,string>={action},verifier='';
 if(action==='start'){verifier=(randomUUID()+randomUUID()).replace(/-/g,'');body.challenge=await digestStringAsync(CryptoDigestAlgorithm.SHA256,verifier);}
 if(action==='finish'){if(!pending)throw new AniListConnectionError('Start connection here again—the secure handoff expired or this app restarted.');body.state=pending.state;body.verifier=pending.verifier;}
 if(action==='disconnect')clearAniListHandshake();
 const result=await backend.functions.invoke('anilist-oauth',{body,signal});
 if(result.error){
  const response=result.error.context;
  if(response instanceof Response){const payload=await response.json().catch(()=>null);const status=response.status;
   const retryAt=Number.isSafeInteger(payload?.retryAt)?payload.retryAt:undefined;
   const message=status===401?'Your Lay session expired. Sign in again.':status===429?'AniList needs a pause. Try after the cooldown.':status===409?'Reconnect AniList to read your dashboard.':status===400?'Authorization did not finish or expired. Start connection again.':'AniList server is unavailable or setup is incomplete. Try again later.';
   throw new AniListConnectionError(message,retryAt);
  }
  throw new AniListConnectionError('Could not reach AniList’s connection service. Try again.');
 }
 const value=result.data;
 if(action==='start'){
  const link=validateAniListHandoff(value,Date.now());
  pending={owner,state:link.state,verifier,expiresAt:link.expiresAt};return {authorizationUrl:link.authorizationUrl};
 }
 if(action==='dashboard')return projectConnectedAnime(value,Date.now());
 if(action==='finish'&&value?.connected===true)clearAniListHandshake();
 if(typeof value?.connected!=='boolean'&&value?.pending!==true)throw new AniListConnectionError('The connection status is unavailable.');
 return {connected:value.connected===true,pending:value.pending===true};
}
