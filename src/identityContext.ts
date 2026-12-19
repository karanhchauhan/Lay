import { createSocialState, transition, type Action, type Persona, type SocialState } from './social.ts';
import { AVATARS } from './catalog.ts';
import type { Route } from './theme.ts';
export const personaForRoute = (route: Route): Persona => route === 'threads' ? 'anonymous' : 'public';
export const matchesRoute = (state: SocialState | null, route: Route) => state?.active === personaForRoute(route);
export function canActInContext(persona: Persona, type: string) {
  if (persona === 'anonymous' && type === 'profile') return false;
  if (persona === 'public' && ['post','reply','vote','save','join','delete-post','choose-threads-identity'].includes(type)) return false;
  return true;
}
export function createAppState(now:number,randomId:string):SocialState {
  const state=createSocialState(now),seed=randomId.replace(/-/g,'').slice(0,8);
  if(!/^[a-f0-9]{8}$/i.test(seed))throw new Error('Random identity unavailable.');
  state.active='public';state.identityVersion=3;
  state.spaces.anonymous.profile={alias:'quiet.orbit.'+seed,bio:'',avatar:AVATARS[parseInt(seed.slice(0,2),16)%AVATARS.length]};
  return state;
}
export function appTransition(state:SocialState,action:Action,now:number) {
  if(!canActInContext(state.active,action.type))return {state,error:state.active==='anonymous'?'Your Threads identity stays the same.':'Open Threads to use your Threads identity.'};
  return transition(state,action,now);
}
