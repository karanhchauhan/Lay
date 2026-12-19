import assert from 'node:assert/strict';
import test from 'node:test';
import { spotifyTrackURL, createSharedSong, visibleSong, SHARE_TTL, openSharedSong } from '../src/links.ts';
import { parsePreferences, encodePreferences, DEFAULT_PREFERENCES } from '../src/preferencesData.ts';
const now = 1791590000000;
const id = '6rqhFgbbKwnb9MLmUQDhG6';
const url = 'https://open.spotify.com/track/' + id;

test('Spotify track links canonicalize and remove attribution/tracking/fragment data', () => {
  for (const value of [url, url + '?si=private-sharing-code#fragment', 'spotify:track:' + id, ' ' + url + ' ', 'https://open.spotify.com/intl-en/track/' + id + '/']) assert.equal(spotifyTrackURL(value), url);
});
test('unsafe schemes, hosts, credentials, ports, profiles and redirect links are rejected', () => {
  for (const value of ['javascript:alert(1)', 'file:///secret', 'http://open.spotify.com/track/' + id, 'https://open.spotify.com.evil.test/track/' + id, 'https://open.spotify.com@evil.test/track/' + id, 'https://user:pass@open.spotify.com/track/' + id, 'https://open.spotify.com:8888/track/' + id, 'https://spotify.link/short', 'https://open.spotify.com/user/someone', 'https://open.spotify.com/playlist/' + id, url + '/extra', url + '%2F', 'spotify:album:' + id, 'https://open.spotify.com/track/short', 'x'.repeat(2049), null, undefined]) assert.equal(spotifyTrackURL(value), null, String(value));
});
test('user shares are bounded, explicitly user-declared and never current playback', () => {
  const song = createSharedSong(url, 'a'.repeat(150), now);
  assert.equal(song.label.length, 100); assert.equal(song.source, 'user-link'); assert.equal(song.expiresAt, now + SHARE_TTL);
  assert.equal(createSharedSong(url, '', NaN), null); assert.equal(createSharedSong('bad', 'No', now), null);
});
test('hidden, stale, future and excessive-duration shares never expose links', () => {
  const song = createSharedSong(url, '', now);
  assert.equal(visibleSong(song, false, now), null);
  assert.equal(visibleSong(song, true, now - 1), null);
  assert.equal(visibleSong(song, true, song.expiresAt), null);
  assert.equal(visibleSong({ ...song, expiresAt: song.expiresAt + 1 }, true, now), null);
  assert.equal(visibleSong({ ...song, sharedAt: NaN }, true, now), null);
  assert.equal(visibleSong(song, true, NaN), null);
  assert.equal(visibleSong({ ...song, privateAccountId: 'canary' }, true, now).privateAccountId, undefined);
});
test('external navigation requires confirmation and current consent; errors are recoverable', async () => {
  const song = createSharedSong(url, 'A song', now); const opened = [];
  const opener = async value => opened.push(value);
  assert.equal(await openSharedSong(song, true, false, now, opener), 'cancelled');
  assert.equal(await openSharedSong(song, false, true, now, opener), 'expired');
  assert.equal(await openSharedSong(song, true, true, song.expiresAt, opener), 'expired');
  assert.deepEqual(opened, []);
  assert.equal(await openSharedSong(song, true, true, now, opener), 'opened'); assert.deepEqual(opened, [url]);
  assert.equal(await openSharedSong(song, true, true, now, async () => { throw new Error('offline'); }), 'failed');
});
test('stored preferences whitelist only onboarding and motion, never identity or sharing consent', () => {
  const polluted = { version: 1, welcomed: true, reducedMotion: true, accessToken: 'secret', publicAlias: 'sensitive', message: 'private', visibility: { area: true, listening: true } };
  const safe = { version: 1, welcomed: true, reducedMotion: true };
  assert.deepEqual(parsePreferences(JSON.stringify(polluted)), safe); assert.deepEqual(JSON.parse(encodePreferences(polluted)), safe);
});
test('unknown, corrupted or oversized preference records fail closed', () => {
  for (const value of [null, '', 'not json', 'null', '[]', '{"version":2,"welcomed":true}', 'a'.repeat(513)]) assert.deepEqual(parsePreferences(value), DEFAULT_PREFERENCES);
  assert.deepEqual(parsePreferences('{"version":1,"welcomed":"true","reducedMotion":1}'), DEFAULT_PREFERENCES);
});
