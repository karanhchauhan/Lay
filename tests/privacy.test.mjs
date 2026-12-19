import assert from 'node:assert/strict';
import test from 'node:test';
import { assertPublicPayload, clusterSnapshot, defaultVisibility, interpretPlayback, PRESENCE_TTL_MS, publicPresence } from '../src/domain.ts';
import { clusterFixtures, mockSpotify, playbackFixture, THREADS, PROFILE } from '../src/demo.ts';
import { isRoute, ROUTES, shouldAnimate, theme } from '../src/theme.ts';

const now = Date.UTC(2026, 9, 9, 12);
const enabled = { area: true, listening: true };

test('both visibility permissions begin off and remain independent', () => {
  assert.deepEqual(defaultVisibility(), { area: false, listening: false });
  const sample = interpretPlayback(playbackFixture('success', now), now);
  assert.equal(publicPresence(sample, { area: true, listening: false }, now).status, 'hidden');
  assert.equal(publicPresence(sample, { area: false, listening: true }, now).status, 'available');
});
test('payload invariant rejects nested point locations, member lists, and credentials', () => {
  for (const field of ['latitude', 'longitude', 'lat', 'lng', 'coordinates', 'position', 'access_token', 'refreshToken', 'privateAccountId', 'spotify_id', 'email', 'memberIds']) {
    assert.throws(() => assertPublicPayload({ outer: [{ [field]: 'sensitive-fixture' }] }), /Unsafe public payload/);
  }
  assert.throws(() => assertPublicPayload({ shape: { type: 'Point' } }));
});
test('cluster projection strips unexpected seed properties and exact counts', () => {
  const seeds = clusterFixtures(now).map(seed => ({ ...seed, coordinates: [1, 2], accountId: 'secret', email: 'hidden@example.test' }));
  const result = clusterSnapshot(seeds, 'district', now);
  assert.equal(result.length, 3);
  assert.deepEqual(result.map(group => group.countLabel), ['20+', '40+', '10+']);
  assert.doesNotThrow(() => assertPublicPayload(result));
  assert.equal(JSON.stringify(result).includes('secret'), false);
  assert.deepEqual(Object.keys(result[0]).sort(), ['region', 'label', 'countLabel', 'mood', 'source', 'privacy'].sort());
});
test('small, expired, future, and malformed groups are suppressed', () => {
  const seed = clusterFixtures(now)[0];
  for (const change of [{ members: 9 }, { members: -4 }, { members: NaN }, { members: 12.5 }, { expiresAt: now }, { observedAt: now + 1 }, { expiresAt: now + PRESENCE_TTL_MS + 1 }, { region: 'unknown' }]) {
    assert.deepEqual(clusterSnapshot([{ ...seed, ...change }], 'district', now), []);
  }
});
test('zoom changes aggregation, not point precision; fixtures are deterministic', () => {
  const result = clusterSnapshot(clusterFixtures(now), 'wide', now);
  assert.equal(result.length, 1);
  assert.equal(result[0].countLabel, '80+');
  assert.deepEqual(result, clusterSnapshot(clusterFixtures(now), 'wide', now));
  assert.doesNotThrow(() => assertPublicPayload(result));
});
test('fresh playback uses observation time and safe fields, never provider metadata', () => {
  const fixture = playbackFixture('success', now);
  fixture.body.timestamp = 1;
  fixture.body.access_token = 'secret';
  fixture.body.item.spotify_id = 'private';
  const value = interpretPlayback(fixture, now);
  assert.equal(value.status, 'available');
  assert.equal(value.observedAt, now - 20_000);
  assert.equal(value.track.title, 'Soft Landing');
  assert.equal(value.privacy, 'hidden');
  assert.doesNotThrow(() => assertPublicPayload(publicPresence(value, enabled, now)));
  assert.equal(JSON.stringify(value).includes('secret'), false);
});
for (const [fixture, expected] of [['204', 'unavailable'], ['401', 'unauthorized'], ['403', 'forbidden'], ['429', 'rate-limited'], ['quota', 'quota-exceeded'], ['private', 'private'], ['paused', 'paused'], ['empty', 'unavailable'], ['stale', 'stale']]) {
  test(fixture + ' cannot claim current listening or expose the previous track', () => {
    const result = interpretPlayback(playbackFixture(fixture, now), now);
    assert.equal(result.status, expected);
    assert.equal(result.track, undefined);
    assert.equal(result.confidence, 'none');
    assert.equal(result.observedAt, null);
  });
}
test('rate backoff honors Retry-After and quota exhaustion has no auto retry', () => {
  assert.equal(interpretPlayback(playbackFixture('429', now), now).retryAt, now + 90_000);
  const unknown = { ...playbackFixture('429', now), retryAfter: 'nonsense' };
  assert.equal(interpretPlayback(unknown, now).retryAt, now + 60_000);
  assert.equal(interpretPlayback(playbackFixture('quota', now), now).retryAt, undefined);
});
test('expiry works at the exact boundary, clamps TTL, and rejects future observations', () => {
  const value = interpretPlayback(playbackFixture('success', now), now);
  assert.equal(publicPresence(value, enabled, value.expiresAt - 1).status, 'available');
  assert.equal(publicPresence(value, enabled, value.expiresAt).status, 'stale');
  assert.equal(publicPresence(value, defaultVisibility(), now).track, undefined);
  const future = { ...playbackFixture('success', now), observedAt: now + 1 };
  assert.equal(interpretPlayback(future, now).status, 'stale');
  const long = { ...playbackFixture('success', now), expiresAt: now + 900_000 };
  assert.equal(interpretPlayback(long, now).expiresAt, long.observedAt + PRESENCE_TTL_MS);
});
test('malformed, unsupported and network responses remain unavailable', async () => {
  assert.equal(interpretPlayback({ ...playbackFixture('success', now), body: { is_playing: true, item: { type: 'episode' } } }, now).status, 'unavailable');
  assert.equal(interpretPlayback({ ...playbackFixture('success', now), status: 500 }, now).status, 'unavailable');
  assert.equal((await mockSpotify.playback('offline', now)).status, 'offline');
  assert.equal((await mockSpotify.playback('loading', now)).status, 'loading');
});
test('mock profile and threads expose only pseudonyms, not private identity links', () => {
  assert.doesNotThrow(() => assertPublicPayload({ profile: PROFILE, threads: THREADS }));
  assert.equal('accountId' in PROFILE, false);
});
test('all four routes are addressable; unknown routes are rejected', () => {
  assert.deepEqual(ROUTES.map(route => route.key), ['map', 'threads', 'chats', 'profile']);
  for (const route of ROUTES) assert.equal(isRoute(route.key), true);
  assert.equal(isRoute('discover'), false);
  assert.equal(isRoute('__proto__'), false);
});
test('system or user reduced-motion preference prevents activity animation', () => {
  assert.equal(shouldAnimate(true, false), false);
  assert.equal(shouldAnimate(false, true), false);
  assert.equal(shouldAnimate(false, false), true);
});
test('main text and button color pairs meet WCAG AA contrast and touch targets', () => {
  const luminance = color => {
    const values = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
  };
  for (const [fg, bg] of [[theme.colors.plum, theme.colors.canvas], [theme.colors.muted, theme.colors.white], [theme.colors.white, theme.colors.plum]]) {
    const values = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    assert.ok((values[0] + .05) / (values[1] + .05) >= 4.5);
  }
  assert.ok(theme.touchTarget >= 44);
});
