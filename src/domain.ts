import type { Cluster, ClusterSeed, Presence, ProviderReply, Region, Track, Visibility, Zoom } from './contracts.ts';

export const PRESENCE_TTL_MS = 120_000;
export const MIN_CLUSTER = 10;
export const defaultVisibility = (): Visibility => ({ area: false, listening: false });

const regions: Record<Region, { label: string; mood: string }> = {
  west: { label: 'Garden quarter', mood: 'Soft sounds & slow afternoons' },
  central: { label: 'Riverside quarter', mood: 'A little soul, a little sunshine' },
  east: { label: 'Old town quarter', mood: 'After-hours discoveries' },
};

// All placements belong to the illustrative renderer, not the payload.
export function clusterSnapshot(seeds: readonly ClusterSeed[], zoom: Zoom, now: number): Cluster[] {
  const counts = new Map<Region, number>();
  for (const seed of seeds) {
    if (!Object.hasOwn(regions, seed.region) || !Number.isSafeInteger(seed.members) || seed.members < 0 ||
        !Number.isFinite(seed.observedAt) || !Number.isFinite(seed.expiresAt) ||
        seed.observedAt > now || seed.expiresAt <= now || seed.expiresAt <= seed.observedAt ||
        seed.expiresAt - seed.observedAt > PRESENCE_TTL_MS) continue;
    const region = zoom === 'wide' ? 'central' : seed.region;
    counts.set(region, (counts.get(region) ?? 0) + seed.members);
  }
  const result: Cluster[] = [];
  for (const [region, count] of counts) {
    if (count < MIN_CLUSTER) continue;
    result.push({
      region, label: zoom === 'wide' ? 'Sample region' : regions[region].label,
      mood: zoom === 'wide' ? 'A whole world of shared sound' : regions[region].mood,
      countLabel: String(Math.floor(count / 10) * 10) + '+',
      source: 'mock', privacy: 'aggregated',
    });
  }
  assertPublicPayload(result);
  return result;
}

export function assertPublicPayload(value: unknown): void {
  const forbidden = /^(lat|lng|lon|latitude|longitude|coordinates|coordinate|position|geolocation|location|accuracy|accountid|privateaccountid|spotifyid|providerid|userid|email|accesstoken|refreshtoken|clientsecret|token|deviceid|members|memberids)$/i;
  const visit = (item: unknown) => {
    if (!item || typeof item !== 'object') return;
    if (Array.isArray(item)) { item.forEach(visit); return; }
    for (const [key, child] of Object.entries(item)) {
      if (forbidden.test(key.replace(/[_-]/g, '')) || (key === 'type' && child === 'Point')) {
        throw new Error('Unsafe public payload field');
      }
      visit(child);
    }
  };
  visit(value);
}

const record = (value: unknown): Record<string, unknown> | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const emptyPresence = (status: Presence['status'], source: Presence['source']): Presence => ({
  status, source, confidence: 'none', privacy: 'hidden', observedAt: null, expiresAt: null,
});
export function safePresence(status: Presence['status'], source: Presence['source'] = 'mock') {
  return emptyPresence(status, source);
}

// Pure response interpreter. No HTTP, tokens, OAuth, caching, or retry scheduler.
export function interpretPlayback(reply: ProviderReply, now: number, source: Presence['source'] = 'mock'): Presence {
  const body = record(reply.body);
  const error = record(body?.error);
  if (reply.status === 429) {
    if (error?.reason === 'QUOTA_EXCEEDED') return emptyPresence('quota-exceeded', source);
    const seconds = Number(reply.retryAfter);
    const wait = Number.isFinite(seconds) && seconds > 0 ? seconds : 60;
    return { ...emptyPresence('rate-limited', source), retryAt: now + Math.ceil(wait * 1000) };
  }
  if (reply.status === 401) return emptyPresence('unauthorized', source);
  if (reply.status === 403) return emptyPresence('forbidden', source);
  if (reply.status !== 200 || !body) return emptyPresence('unavailable', source);
  if (record(body.device)?.is_private_session === true) return emptyPresence('private', source);
  if (body.is_playing === false) return emptyPresence('paused', source);
  const item = record(body.item);
  const artists = Array.isArray(item?.artists) ? item.artists.map(record) : [];
  if (body.is_playing !== true || item?.type !== 'track' || typeof item.name !== 'string' ||
      item.name.length === 0 || artists.length === 0 || artists.some(artist => typeof artist?.name !== 'string')) {
    return emptyPresence('unavailable', source);
  }
  if (!Number.isFinite(reply.observedAt) || !Number.isFinite(reply.expiresAt) ||
      reply.observedAt > now || reply.expiresAt <= now || reply.expiresAt <= reply.observedAt ||
      now - reply.observedAt >= PRESENCE_TTL_MS) return emptyPresence('stale', source);
  const track: Track = { title: item.name.slice(0, 160), artist: artists.map(artist => artist!.name).join(', ').slice(0, 160), art: 'dusk' };
  // Provider timestamp is deliberately ignored: it is not our observation time.
  return { status: 'available', source, confidence: 'limited', privacy: 'hidden', observedAt: reply.observedAt,
    expiresAt: Math.min(reply.expiresAt, reply.observedAt + PRESENCE_TTL_MS), track };
}

export function publicPresence(snapshot: Presence, visibility: Visibility, now: number): Presence {
  if (!visibility.listening) return emptyPresence('hidden', snapshot.source);
  if (snapshot.status !== 'available') {
    const result = emptyPresence(snapshot.status, snapshot.source);
    return snapshot.status === 'rate-limited' && snapshot.retryAt ? { ...result, retryAt: snapshot.retryAt } : result;
  }
  if (snapshot.observedAt === null || snapshot.expiresAt === null || !snapshot.track ||
      !Number.isFinite(snapshot.observedAt) || !Number.isFinite(snapshot.expiresAt) ||
      snapshot.observedAt > now || now >= snapshot.expiresAt ||
      now - snapshot.observedAt >= PRESENCE_TTL_MS) return emptyPresence('stale', snapshot.source);
  return { status: 'available', source: snapshot.source, confidence: 'limited', privacy: 'aggregate-only',
    observedAt: snapshot.observedAt, expiresAt: Math.min(snapshot.expiresAt, snapshot.observedAt + PRESENCE_TTL_MS),
    track: { title: snapshot.track.title, artist: snapshot.track.artist, art: snapshot.track.art } };
}

export function presenceMessage(presence: Presence, now: number): string {
  if (presence.status === 'available' && presence.observedAt !== null) return 'Last observed ' + Math.max(0, Math.floor((now - presence.observedAt) / 1000)) + 's ago';
  const messages: Record<Exclude<Presence['status'], 'available'>, string> = {
    hidden: 'Listening visibility is off', loading: 'Checking a sample observation…', 'not-linked': 'No music service connected',
    unavailable: 'Listening information is not currently available', unauthorized: 'Authorization expired — reconnect required',
    forbidden: 'Access is unavailable for this app or account', 'rate-limited': 'Taking a break — refresh is rate limited',
    'quota-exceeded': 'Provider quota reached — automatic retries stopped', stale: 'This observation has expired',
    paused: 'Playback was last observed paused', private: 'Listening information is private', offline: 'You’re offline — browsing samples still works',
  };
  return messages[presence.status as Exclude<Presence['status'], 'available'>] ?? 'Listening information is not currently available';
}
