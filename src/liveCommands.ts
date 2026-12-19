import type { Action, Persona, SocialState } from './social.ts';
import { assertPublicPayload } from './domain.ts';
export type LiveAction = Action | { type: 'request-chat'; alias: string; intro: string } | { type:'choose-threads-identity'; alias:string; avatar:string };
export function readSnapshot(value: unknown, persona: Persona): SocialState {
  assertPublicPayload(value);
  const data = value as SocialState | null;
  if (!data || data.live !== true || data.active !== persona || !data.spaces) throw new Error('Invalid server response.');
  for (const key of ['anonymous', 'public'] as const) {
    const s = data.spaces[key];
    if (!s || typeof s.profile?.alias !== 'string' || !Array.isArray(s.posts) || !Array.isArray(s.chats) || !Array.isArray(s.saved) || !Array.isArray(s.joined) || !Array.isArray(s.votes) || !Array.isArray(s.muted) || s.visibility?.area !== false || s.visibility?.listening !== false || s.sharedSong !== null) throw new Error('Invalid server response.');
  }
  if (!Array.isArray(data.blocked)) throw new Error('Invalid server response.');
  return data;
}

// Keep an uncertain mutation's ID until the caller retries that SAME action.
// Never automatically resubmit a message with a fresh ID after a timeout.
export class CommandTicket {
  private pending: { fingerprint: string; id: string } | null = null;
  private busy = false;
  get blocked() { return this.busy || this.pending !== null; }
  begin(persona: Persona, action: LiveAction, id: () => string) {
    if (this.busy) throw new Error('Wait for the current action to finish.');
    const fingerprint = JSON.stringify([persona, action]);
    if (this.pending && this.pending.fingerprint !== fingerprint) throw new Error('The last action is unconfirmed. Retry it unchanged before making another change.');
    this.pending ??= { fingerprint, id: id() }; this.busy = true; return this.pending.id;
  }
  finish(confirmed: boolean) { this.busy = false; if (confirmed) this.pending = null; }
}
