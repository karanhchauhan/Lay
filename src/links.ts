// Allow only direct track links. No redirects, arbitrary hosts, user profiles,
// playlists, tracking parameters, OAuth state, or executable URI schemes.
export function spotifyTrackURL(input: string): string | null {
  if (typeof input !== 'string' || input.length > 2048) return null;
  const text = input.trim();
  const uri = /^spotify:track:([A-Za-z0-9]{22})$/.exec(text);
  if (uri) return 'https://open.spotify.com/track/' + uri[1];
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com' || url.port || url.username || url.password) return null;
    const match = /^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]{22})\/?$/.exec(url.pathname);
    return match ? 'https://open.spotify.com/track/' + match[1] : null;
  } catch { return null; }
}

export type SharedSong = { url: string; label: string; sharedAt: number; expiresAt: number; source: 'user-link' };
export const SHARE_TTL = 10 * 60_000;
export function createSharedSong(input: string, label: string, now: number): SharedSong | null {
  const url = spotifyTrackURL(input);
  if (!url || !Number.isFinite(now)) return null;
  return { url, label: label.trim().slice(0, 100) || 'A song to share', sharedAt: now, expiresAt: now + SHARE_TTL, source: 'user-link' };
}
export function visibleSong(song: SharedSong | null, consent: boolean, now: number): SharedSong | null {
  if (!song || !consent || !Number.isFinite(now) || !Number.isFinite(song.sharedAt) || !Number.isFinite(song.expiresAt) ||
      song.sharedAt > now || song.expiresAt <= now || song.expiresAt <= song.sharedAt || song.expiresAt - song.sharedAt > SHARE_TTL) return null;
  const url = spotifyTrackURL(song.url);
  return url ? { url, label: song.label.slice(0, 100), sharedAt: song.sharedAt, expiresAt: song.expiresAt, source: 'user-link' } : null;
}

// Injectable opener makes failure and confirmation behavior testable without
// contacting Spotify. Success means navigation only, never playback started.
export async function openSharedSong(song: SharedSong, consent: boolean, confirmed: boolean, now: number, open: (url: string) => Promise<unknown>): Promise<'opened' | 'cancelled' | 'expired' | 'failed'> {
  if (!confirmed) return 'cancelled';
  const safe = visibleSong(song, consent, now);
  if (!safe) return 'expired';
  try { await open(safe.url); return 'opened'; } catch { return 'failed'; }
}
