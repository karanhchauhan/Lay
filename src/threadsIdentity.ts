import type { AvatarKind } from './catalog';

export const THREAD_THEMES = ['After hours','Story worlds','On repeat','Soft nature'] as const;
export type ThreadTheme = typeof THREAD_THEMES[number];
export type ThreadIdentityChoice = { alias:string; avatar:AvatarKind };
const themes: Record<ThreadTheme,{first:readonly string[];second:readonly string[];avatars:readonly AvatarKind[]}> = {
  'After hours': {first:['velvet','midnight','lunar'],second:['orbit','echo','moon','glow'],avatars:['moon','ghost','star']},
  'Story worlds': {first:['paper','quiet','golden'],second:['story','comet','spark'],avatars:['fox','bunny','star']},
  'On repeat': {first:['electric','soft','silver'],second:['radio','echo','tide'],avatars:['cat','cloud','sun']},
  'Soft nature': {first:['moss','golden','quiet'],second:['fern','tide','glow'],avatars:['leaf','frog','bear']},
};
// Seed must be fresh random bytes supplied by the caller; it never comes from a provider.
export function threadIdentityChoices(theme:ThreadTheme,seed:string):ThreadIdentityChoice[]{
  if(!/^[a-f0-9]{32}$/i.test(seed))throw new Error('New identity choices are unavailable.');
  const words=themes[theme];
  return Array.from({length:3},(_,i)=>{
    const n=parseInt(seed.slice(i*4,i*4+4),16);
    return {alias:`${words.first[(n+i)%words.first.length]}.${words.second[(Math.floor(n/3)+i)%words.second.length]}.${seed.slice(20+i*2,22+i*2).toLowerCase()}`,avatar:words.avatars[(Math.floor(n/7)+i)%words.avatars.length]};
  });
}
