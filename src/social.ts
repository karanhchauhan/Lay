import { defaultVisibility } from './domain.ts';
import type { Visibility } from './contracts.ts';
import { createSharedSong, type SharedSong } from './links.ts';

export type Persona = 'anonymous' | 'public';
import { AVATARS, COMMUNITIES, type AvatarKind } from './catalog.ts';
export { COMMUNITIES } from './catalog.ts';
export type { AvatarKind } from './catalog.ts';
export type Profile = { alias: string; bio: string; avatar: AvatarKind };
export type Reply = { id: string; alias: string; avatar: AvatarKind; body: string; parentId: string | null; createdAt: number; mine: boolean };
export type Post = { id: string; alias: string; avatar: AvatarKind; community: string; title: string; body: string; createdAt: number; votes: number; replies: Reply[]; mine: boolean };
export type Message = { id: string; body: string; mine: boolean; createdAt: number; status: 'sample' | 'local' | 'failed' | 'sent' };
export type Conversation = { id: string; alias: string; avatar: AvatarKind; intro: string; introMine?: boolean; createdAt?: number; status: 'request' | 'accepted' | 'outgoing'; unread: boolean; messages: Message[] };
export type ReportReason = 'Harassment' | 'Spam' | 'Privacy concern' | 'Harmful content';
export const REPORT_REASONS: ReportReason[] = ['Harassment', 'Spam', 'Privacy concern', 'Harmful content'];
export const DEMO_MAIN_PEERS: {alias:string;avatar:AvatarKind}[] = [{alias:'blue.dawn',avatar:'cat'},{alias:'amber.sky',avatar:'bunny'},{alias:'river.days',avatar:'frog'}];
export type Space = { profile: Profile; visibility: Visibility; posts: Post[]; saved: string[]; votes: string[]; joined: string[]; muted: string[]; chats: Conversation[]; sharedSong: SharedSong | null };
export type SocialState = { live?: boolean; catalogVersion?: number; identityVersion?: number; active: Persona; spaces: Record<Persona, Space>; blocked: string[]; reports: { alias: string; reason: ReportReason; createdAt: number }[]; sequence: number; recentActions: number[] };

function seedPosts(now: number): Post[] {
  const data = [
    ['little.comet', 'moon', 'after hours', 'What’s a tiny thing that made today better?', 'Mine was taking the long way home. No headphones for once, just the city doing its thing.', 42],
    ['moss.radio', 'leaf', 'everyday life', 'The underrated joy of having absolutely no plans.', 'A slow Saturday, one open window, and a cup of something warm. What does your perfect nothing-day look like?', 31],
    ['soft.satellite', 'star', 'on repeat', 'What song feels like a place you’ve never been?', 'A slow guitar and a train-window feeling. Tell me about the songs that take you somewhere else.', 58],
    ['paper.sun', 'leaf', 'creative corner', 'Show up badly. That’s still showing up.', 'I made a very wonky little clay bowl today. Trying to get comfortable with being a beginner again.', 24],
    ['violet.hour', 'star', 'anime & manga', 'Which fictional world would you disappear into?', 'A quiet, cosy anime world or a manga with impossible skies? Share a favourite without spoilers.', 19],
  ] as const;
  return data.map((row, i) => ({ id: 'sample-' + i, alias: row[0], avatar: row[1], community: row[2], title: row[3], body: row[4], votes: row[5], createdAt: now - (i + 1) * 3_600_000, mine: false,
    replies: [{ id: 'sample-reply-' + i, alias: 'cloud.lines', avatar: 'star', body: i === 2 ? 'The sort of song that makes even a short walk feel like the end of a film.' : 'This is the kind of small good thing I needed to read today.', parentId: null, createdAt: now - (i + 1) * 1_800_000, mine: false }] }));
}
function seedChats(now: number, persona: Persona): Conversation[] {
  const peers = persona === 'anonymous' ? ['moss.radio', 'little.comet'] : ['blue.dawn', 'amber.sky'];
  return peers.map((alias, i) => ({ id: 'chat-' + persona + '-' + i, alias, avatar: i ? 'star' : 'leaf', status: i ? 'request' : 'accepted', unread: true,
    intro: i ? 'Would love to trade a few everyday discoveries.' : 'A conversation from /after hours',
    introMine: false, createdAt: now - (i + 1) * 600_000,
    messages: [{ id: 'hello-' + i, body: i ? 'Hi! Your thread made me smile. Want to chat?' : 'That little Sunday ritual you mentioned sounds lovely. Mine is a walk with no destination.', mine: false, createdAt: now - (i + 1) * 600_000, status: 'sample' }] }));
}
export function createSocialState(now: number): SocialState {
  const space = (persona: Persona): Space => ({ profile: persona === 'anonymous' ? { alias: 'quiet.orbit', bio: 'A little anonymous. A lot of me.', avatar: 'moon' } : { alias: 'sunny.days', bio: 'Collecting songs and small good things.', avatar: 'leaf' },
    visibility: defaultVisibility(), posts: seedPosts(now), saved: [], votes: [], joined: ['after hours'], muted: [], chats: seedChats(now, persona), sharedSong: null });
  return { active: 'anonymous', spaces: { anonymous: space('anonymous'), public: space('public') }, blocked: [], reports: [], sequence: 0, recentActions: [] };
}

export type Action =
  | { type: 'switch'; persona: Persona }
  | { type: 'visibility'; key: keyof Visibility; value: boolean }
  | { type: 'profile'; alias: string; bio: string; avatar: AvatarKind }
  | { type: 'post'; community: string; title: string; body: string }
  | { type: 'reply'; postId: string; body: string; parentId: string | null }
  | { type: 'vote' | 'save' | 'delete-post'; postId: string }
  | { type: 'join'; community: string }
  | { type: 'mute' | 'block' | 'unblock'; alias: string }
  | { type: 'report'; alias: string; reason: ReportReason }
  | { type: 'unmute'; alias: string }
  | { type: 'accept' | 'decline' | 'read' | 'delete-chat'; chatId: string }
  | { type: 'message'; chatId: string; body: string; offline: boolean }
  | { type: 'request-chat'; alias: string; intro: string }
  | { type: 'retry'; chatId: string; messageId: string; offline: boolean }
  | { type: 'share-song'; url: string; label: string }
  | { type: 'clear-song' };
export type Transition = { state: SocialState; error?: string };
const toggle = (list: string[], value: string) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];
const clean = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim();

// Local-only preview state machine. None of these checks replace authorization,
// server-side moderation or abuse controls for a real multi-user service.
export function transition(state: SocialState, action: Action, now: number): Transition {
  const fail = (error: string): Transition => ({ state, error });
  if (!Number.isFinite(now)) return fail('The device clock is unavailable. Try again.');
  const source = state.spaces[state.active];
  const space: Space = { ...source };
  let next = { ...state, spaces: { ...state.spaces, [state.active]: space } };
  const id = () => 'local-' + (++next.sequence);
  const limited = ['post', 'reply', 'message', 'retry', 'report', 'share-song'].includes(action.type);
  if (limited) {
    const recent = state.recentActions.filter(time => time > now - 60_000);
    if (recent.length >= 8) return fail('A little breather—try again in a minute.');
    next.recentActions = [...recent, now];
  }
  const post = 'postId' in action ? source.posts.find(item => item.id === action.postId) : undefined;
  if ('postId' in action && (!post || state.blocked.includes(post.alias) || source.muted.includes(post.alias))) return fail('That conversation is no longer available.');
  const chat = 'chatId' in action ? source.chats.find(item => item.id === action.chatId) : undefined;
  if ('chatId' in action && (!chat || state.blocked.includes(chat.alias))) return fail('That chat is no longer available.');
  switch (action.type) {
    case 'switch': {
      if (!['public', 'anonymous'].includes(action.persona)) return fail('Unknown profile.');
      if (action.persona === state.active) return { state };
      // Leaving either persona withdraws ephemeral sharing in BOTH contexts.
      next = { ...next, active: action.persona, spaces: {
        anonymous: { ...state.spaces.anonymous, visibility: defaultVisibility(), sharedSong: null },
        public: { ...state.spaces.public, visibility: defaultVisibility(), sharedSong: null },
      } };
      break;
    }
    case 'visibility':
      space.visibility = { ...source.visibility, [action.key]: action.value };
      if (action.key === 'listening' && !action.value) space.sharedSong = null;
      break;
    case 'profile': {
      if (!AVATARS.includes(action.avatar)) return fail('Choose an available avatar.');
      const alias = clean(action.alias).toLowerCase();
      if (!/^[a-z][a-z0-9._]{2,23}$/.test(alias)) return fail('Use 3–24 lowercase letters, numbers, dots or underscores. Start with a letter.');
      if (Object.entries(state.spaces).some(([key, value]) => key !== state.active && value.profile.alias === alias) || source.posts.some(item => !item.mine && item.alias === alias) || source.chats.some(item => item.alias === alias)) return fail('Choose a different alias for this profile.');
      if (clean(action.bio).length > 160) return fail('Keep your bio within 160 characters.');
      space.profile = { alias, bio: clean(action.bio), avatar: action.avatar };
      space.posts = source.posts.map(item => ({ ...item, ...(item.mine ? { alias, avatar: action.avatar } : {}), replies: item.replies.map(reply => reply.mine ? { ...reply, alias, avatar: action.avatar } : reply) }));
      break;
    }
    case 'post': {
      const title = clean(action.title); const body = clean(action.body);
      if (!COMMUNITIES.some(item => item === action.community)) return fail('Choose one of the available communities.');
      if (title.length < 3 || title.length > 140 || body.length < 1 || body.length > 2000) return fail('Add a title (3–140 characters) and a thought (1–2,000 characters).');
      if (source.posts.filter(item => item.mine).length >= 50) return fail('This preview holds 50 posts per profile. Delete one to make room.');
      space.posts = [{ id: id(), alias: source.profile.alias, avatar: source.profile.avatar, community: action.community, title, body, createdAt: now, votes: 0, replies: [], mine: true }, ...source.posts];
      break;
    }
    case 'reply': {
      const body = clean(action.body);
      if (!body || body.length > 1000) return fail('Replies need 1–1,000 characters.');
      if (post!.replies.length >= 100) return fail('This preview conversation has reached its reply limit.');
      const parent = post!.replies.find(item => item.id === action.parentId);
      if (action.parentId && (!parent || parent.parentId !== null || state.blocked.includes(parent.alias) || source.muted.includes(parent.alias))) return fail('Reply to a visible top-level comment.');
      const reply: Reply = { id: id(), alias: source.profile.alias, avatar: source.profile.avatar, body, parentId: action.parentId, createdAt: now, mine: true };
      space.posts = source.posts.map(item => item.id === post!.id ? { ...item, replies: [...item.replies, reply] } : item);
      break;
    }
    case 'vote': space.votes = toggle(source.votes, post!.id); break;
    case 'save': space.saved = toggle(source.saved, post!.id); break;
    case 'delete-post':
      if (!post!.mine) return fail('Only your own posts can be deleted.');
      space.posts = source.posts.filter(item => item.id !== post!.id);
      space.saved = source.saved.filter(item => item !== post!.id);
      space.votes = source.votes.filter(item => item !== post!.id);
      break;
    case 'join':
      if (!COMMUNITIES.some(item => item === action.community)) return fail('Unknown community.');
      space.joined = toggle(source.joined, action.community); break;
    case 'mute': space.muted = [...new Set([...source.muted, action.alias])]; break;
    case 'unmute': space.muted = source.muted.filter(alias => alias !== action.alias); break;
    case 'unblock': next.blocked = state.blocked.filter(alias => alias !== action.alias); break;
    case 'block': case 'report':
      if (Object.values(state.spaces).some(value => value.profile.alias === action.alias)) return fail('You cannot block your own profile.');
      next.blocked = [...new Set([...state.blocked, action.alias])];
      if (action.type === 'report') {
        if (!REPORT_REASONS.includes(action.reason)) return fail('Choose a report reason.');
        next.reports = [...state.reports, { alias: action.alias, reason: action.reason, createdAt: now }].slice(-100);
      }
      break;
    case 'request-chat': {
      const intro=clean(action.intro);
      const peer=state.active==='public'?DEMO_MAIN_PEERS.find(p=>p.alias===action.alias):source.posts.find(p=>!p.mine&&p.alias===action.alias);
      if(!peer||state.blocked.includes(action.alias)||Object.values(state.spaces).some(s=>s.profile.alias===action.alias))return fail('That profile is unavailable.');
      if(!intro||intro.length>160)return fail('A first message needs 1–160 characters.');
      if(source.chats.some(c=>c.alias===action.alias))return fail('That conversation already exists.');
      space.chats=[...source.chats,{id:id(),alias:peer.alias,avatar:peer.avatar,intro,introMine:true,createdAt:now,status:'outgoing',unread:false,messages:[]}];
      break;
    }
    case 'accept':
      if(chat!.status!=='request')return fail('Only the recipient can accept.');
      space.chats = source.chats.map(item => item.id === chat!.id ? { ...item, status: 'accepted', unread: false } : item); break;
    case 'read': space.chats = source.chats.map(item => item.id === chat!.id ? { ...item, unread: false } : item); break;
    case 'decline': case 'delete-chat': space.chats = source.chats.filter(item => item.id !== chat!.id); break;
    case 'message': {
      const body = clean(action.body);
      if (chat!.status !== 'accepted') return fail('Accept this request before replying.');
      if (!body || body.length > 1000) return fail('Messages need 1–1,000 characters.');
      if (chat!.messages.length >= 100) return fail('This local chat has reached its message limit.');
      const message: Message = { id: id(), body, mine: true, createdAt: now, status: action.offline ? 'failed' : 'local' };
      space.chats = source.chats.map(item => item.id === chat!.id ? { ...item, messages: [...item.messages, message] } : item);
      break;
    }
    case 'retry':
      if (chat!.status !== 'accepted') return fail('Accept this request before replying.');
      if (action.offline) return fail('Still offline in this preview. Restore the ready state first.');
      space.chats = source.chats.map(item => item.id === chat!.id ? { ...item, messages: item.messages.map(message => message.id === action.messageId && message.mine && message.status === 'failed' ? { ...message, status: 'local' } : message) } : item);
      break;
    case 'share-song':
      if (!source.visibility.listening) return fail('Enable listening visibility before sharing a song.');
      space.sharedSong = createSharedSong(action.url, action.label, now);
      if (!space.sharedSong) return fail('Paste a direct Spotify track link, not a playlist, profile or shortened link.');
      break;
    case 'clear-song': space.sharedSong = null; break;
  }
  return { state: next };
}

export function visiblePosts(state: SocialState, options: { query?: string; community?: string; sort?: 'new' | 'top' | 'discussed'; since?: number; savedOnly?: boolean; joinedOnly?: boolean } = {}): Post[] {
  const space = state.spaces[state.active]; const query = (options.query ?? '').trim().toLowerCase();
  return space.posts.filter(item => !state.blocked.includes(item.alias) && !space.muted.includes(item.alias) &&
    (!options.community || item.community === options.community) && (!options.savedOnly || space.saved.includes(item.id)) &&
    (!options.joinedOnly || space.joined.includes(item.community)) && (!options.since || item.createdAt >= options.since) && (item.title + ' ' + item.body + ' ' + item.community).toLowerCase().includes(query))
    .map(item => ({ ...item, replies: item.replies.filter(reply => !state.blocked.includes(reply.alias) && !space.muted.includes(reply.alias)) }))
    .sort((a, b) => options.sort === 'top' ? (b.votes + Number(space.votes.includes(b.id))) - (a.votes + Number(space.votes.includes(a.id))) || b.createdAt - a.createdAt : options.sort === 'discussed' ? b.replies.length - a.replies.length || b.createdAt - a.createdAt : b.createdAt - a.createdAt);
}
export function visibleChats(state: SocialState): Conversation[] {
  return state.spaces[state.active].chats.filter(chat => !state.blocked.includes(chat.alias)).slice().sort((a, b) => (b.messages.at(-1)?.createdAt ?? 0) - (a.messages.at(-1)?.createdAt ?? 0));
}
export function publicProfile(state: SocialState): Profile {
  const profile = state.spaces[state.active].profile;
  return { alias: profile.alias, bio: profile.bio, avatar: profile.avatar };
}
// Owner-initiated export is scoped to ONE persona and explicitly omits the other
// persona, private conversation bodies and any hypothetical private account ID.
export function exportSpace(state: SocialState) {
  const space = state.spaces[state.active];
  return { format: 'lay-local-preview-v1', profile: publicProfile(state), visibility: { ...space.visibility },
    ownPosts: space.posts.filter(post => post.mine).map(post => ({ title: post.title, body: post.body, community: post.community })),
    ownReplies: space.posts.flatMap(post => post.replies.filter(reply => reply.mine).map(reply => ({ body: reply.body, postTitle: post.title }))),
    savedPostIds: [...space.saved], joinedCommunities: [...space.joined], blockedAliases: [...state.blocked], mutedAliases: [...space.muted],
    localReportCount: state.reports.length, localMessageCount: space.chats.reduce((sum, chat) => sum + chat.messages.filter(message => message.mine).length, 0),
    note: 'Device-session preview, not an account export. Private message bodies and the other persona are omitted.' };
}
