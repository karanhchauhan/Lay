import type { ClusterSeed, ProviderReply, SpotifyAdapter, Thread, Track } from './contracts.ts';
import { interpretPlayback, PRESENCE_TTL_MS, safePresence } from './domain.ts';

// Original fictional titles, artists, and art; never fetched Spotify content.
export const TRACKS: Track[] = [
  { title: 'Soft Landing', artist: 'The Sunday Club', art: 'dusk' },
  { title: 'Somewhere in Bloom', artist: 'Paper Gardens', art: 'garden' },
  { title: 'A Little Longer', artist: 'Blue Hours', art: 'tide' },
];
export const SCENARIOS = [
  { key: 'success', label: 'Fresh observation' }, { key: '204', label: 'No content · 204' },
  { key: '401', label: 'Expired access · 401' }, { key: '403', label: 'No access · 403' },
  { key: '429', label: 'Rate limited · 429' }, { key: 'quota', label: 'Quota exceeded' },
  { key: 'private', label: 'Private session' }, { key: 'paused', label: 'Paused' },
  { key: 'stale', label: 'Expired observation' }, { key: 'offline', label: 'Offline' },
  { key: 'loading', label: 'Loading' }, { key: 'empty', label: 'Empty item' },
] as const;

export function playbackFixture(scenario: string, now: number): ProviderReply {
  const result: ProviderReply = {
    status: 200, observedAt: now - 20_000, expiresAt: now + 100_000,
    body: { is_playing: true, device: { is_private_session: false }, item: { type: 'track', name: TRACKS[0].title, artists: [{ name: TRACKS[0].artist }] } },
  };
  if (['204', '401', '403', '429'].includes(scenario)) return { ...result, status: Number(scenario), body: undefined, retryAfter: scenario === '429' ? '90' : undefined };
  if (scenario === 'quota') return { ...result, status: 429, body: { error: { reason: 'QUOTA_EXCEEDED' } } };
  if (scenario === 'stale') return { ...result, observedAt: now - PRESENCE_TTL_MS - 1, expiresAt: now - 1 };
  if (scenario === 'empty') return { ...result, body: { is_playing: true, item: null } };
  if (scenario === 'private') return { ...result, body: { ...result.body as object, device: { is_private_session: true } } };
  if (scenario === 'paused') return { ...result, body: { ...result.body as object, is_playing: false } };
  return result;
}
export const mockSpotify: SpotifyAdapter = {
  mode: 'mock',
  async playback(scenario, now) {
    if (scenario === 'offline' || scenario === 'loading') return safePresence(scenario);
    return interpretPlayback(playbackFixture(scenario, now), now);
  },
  async disconnect() { /* No provider account exists in M1. */ },
};
export function clusterFixtures(now: number): ClusterSeed[] {
  return [
    { region: 'west', members: 27, observedAt: now, expiresAt: now + PRESENCE_TTL_MS },
    { region: 'central', members: 43, observedAt: now, expiresAt: now + PRESENCE_TTL_MS },
    { region: 'east', members: 18, observedAt: now, expiresAt: now + PRESENCE_TTL_MS },
  ];
}
export const THREADS: Thread[] = [
  { id: 'thread-garden', alias: 'little.comet', avatar: 'moon', community: 'after hours', title: 'What song feels like a place you’ve never been?', body: 'For me it’s a slow guitar and a train-window kind of feeling. I want to hear your somewhere-else songs.', replies: 12, reactions: 28 },
  { id: 'thread-tea', alias: 'moss.radio', avatar: 'leaf', community: 'small discoveries', title: 'An album for a slow Sunday. No skips, no rush.', body: 'A tiny listening ritual: make tea, put your phone down, let one whole record unfold.', replies: 8, reactions: 19 },
  { id: 'thread-night', alias: 'soft.satellite', avatar: 'star', community: 'on repeat', title: 'The five seconds that make you replay the whole track.', body: 'Sometimes the smallest detail is the thing that stays with you.', replies: 16, reactions: 34 },
];
export const PROFILE = { alias: 'quiet.orbit', avatar: 'moon' as const, caption: 'A little anonymous. A lot of you.' };
