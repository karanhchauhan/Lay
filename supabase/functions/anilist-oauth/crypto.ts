const enc=new TextEncoder();
export async function hash(value:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value)))].map(n=>n.toString(16).padStart(2,'0')).join('');}
export function nonce(){return [...crypto.getRandomValues(new Uint8Array(32))].map(n=>n.toString(16).padStart(2,'0')).join('');}
const b64=(value:Uint8Array)=>btoa(String.fromCharCode(...value));
const bytes=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
async function key(secret:string){
 if(secret.length<24)throw new Error('Provider unavailable');
 const material=await crypto.subtle.importKey('raw',enc.encode(secret),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('Lay AniList 00000'),info:enc.encode('token-storage-v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(secret:string,owner:string,value:unknown){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('lay:anilist:'+owner)},await key(secret),enc.encode(JSON.stringify(value)));
 return 'v1.'+b64(iv)+'.'+b64(new Uint8Array(encrypted));
}
export async function unseal(secret:string,owner:string,envelope:string):Promise<unknown>{
 const [version,iv,body,...extra]=envelope.split('.');if(version!=='v1'||!iv||!body||extra.length||envelope.length>18000)throw new Error('Reconnect AniList');
 const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:enc.encode('lay:anilist:'+owner)},await key(secret),bytes(body));
 return JSON.parse(new TextDecoder().decode(decrypted));
}
