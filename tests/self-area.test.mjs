import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { coarseArea, areaCenter, areaBounds, AREA_TTL, NearbySession } from '../src/nearbyLocation.ts';
import { privateAreaCenter } from '../src/privateSelfArea.ts';
import { assertPublicPayload } from '../src/domain.ts';
const now = 1_800_000_000_000;

test('private self avatar uses one coarse centroid for all fixes in the cell, independent of geography zoom', () => {
  const a = coarseArea(19.076123, 72.877456, 100, now, now);
  const b = coarseArea(19.077, 72.879, 100, now, now);
  assert.equal(a.cell, b.cell);
  assert.deepEqual(privateAreaCenter(a, now), areaCenter(a));
  assert.deepEqual(privateAreaCenter(a, now), privateAreaCenter(b, now));
  assert.notDeepEqual(privateAreaCenter(a, now), [72.877456, 19.076123]);
  assert.throws(() => assertPublicPayload({ coordinates: privateAreaCenter(a, now) }));
  assertPublicPayload(a);
});
test('private self avatar rejects missing, stale, future, malformed and overlong areas', () => {
  const a = coarseArea(19.076, 72.877, 100, now, now);
  for (const value of [null, undefined, { ...a, cell: 'bad' }, { ...a, cell: 'area1:1:2' },
    { ...a, expiresAt: now }, { ...a, expiresAt: now + AREA_TTL + 1 },
    { ...a, observedAt: now + 1 }, { ...a, observedAt: NaN }, { ...a, expiresAt: Infinity }]) {
    assert.equal(privateAreaCenter(value, now), null);
  }
  assert.equal(privateAreaCenter(a, now + AREA_TTL), null);
});
test('neighbourhood cell encloses the fix, stays about 1 km, and legacy cells retain their old meaning', () => {
  const area = coarseArea(19.076123, 72.877456, 100, now, now);
  assert.match(area.cell, /^area2:/);
  const [[west, south], [east, north]] = areaBounds(area);
  assert.ok(west <= 72.877456 && east >= 72.877456 && south <= 19.076123 && north >= 19.076123);
  assert.ok(north - south < .010001 && north - south > .009999);
  const [x, y] = areaCenter(area);
  assert.ok(Math.hypot((x - 72.877456) * Math.cos(y * Math.PI / 180), y - 19.076123) * 111.32 < .8);
  assert.equal(coarseArea(19.076123, 72.877456, 1001, now, now), null);
  assert.ok(Math.abs(areaBounds({ cell: 'area1:2181:4777' })[1][1] - areaBounds({ cell: 'area1:2181:4777' })[0][1] - .05) < 1e-9);
});
test('withdrawing location removes the self avatar and ignores late fixes', async () => {
  let receive, cancelled = false, visible = null;
  const tracker = new NearbySession({ permission: async () => true, watch: async r => { receive = r; return () => { cancelled = true; }; } },
    state => { visible = privateAreaCenter(state.area, now); }, () => now);
  await tracker.start(); receive(coarseArea(19.076, 72.877, 100, now, now)); assert.ok(visible);
  tracker.stop(); assert.equal(visible, null); assert.ok(cancelled);
  receive(coarseArea(19.076, 72.877, 100, now, now)); assert.equal(visible, null);
});
test('map wiring uses main avatar/coarse centre only; fixture is development-only and never requests GPS', async () => {
  const shell = await readFile(new URL('../src/LiveShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /NearbyMap avatar=\{state\.spaces\.public\.profile\.avatar\}/);
  for (const file of ['src/RealMap.tsx', 'src/RealMap.web.tsx', 'src/privateSelfArea.ts', 'src/SelfAreaBadge.tsx']) {
    const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /UserLocation|GeolocateControl|navigator\.geolocation|fetch\(|\.rpc\(|console\.|localStorage|AsyncStorage/);
  }
  const web = await readFile(new URL('../src/RealMap.web.tsx', import.meta.url), 'utf8');
  assert.match(web, /setLngLat\(center\)/); assert.match(web, /marker\?\.remove\(\)/); assert.match(web, /badgeRoot\?\.unmount\(\)/);
  assert.match(web, /center, zoom: 11/); assert.doesNotMatch(web, /addLayer\(|addSource\(/);
  const native = await readFile(new URL('../src/RealMap.tsx', import.meta.url), 'utf8');
  assert.match(native, /camera\.current\?\.easeTo\(\{ center, zoom: 11/);
  assert.match(native, /<Marker id="private-self-area" lngLat=\{center\}/);
  const driver = await readFile(new URL('../src/locationDriver.ts', import.meta.url), 'utf8');
  assert.match(driver, /getCurrentPositionAsync/);assert.match(driver, /Accuracy\.High/);
  assert.match(driver, /getLastKnownPositionAsync/);assert.match(driver, /requiredAccuracy: 1000/);
  const nearby = await readFile(new URL('../src/NearbyMap.tsx', import.meta.url), 'utf8');
  assert.match(nearby, /Open full-screen map/);assert.match(nearby, /<RealMap expanded area=\{location\.area\}/);
  assert.ok(nearby.indexOf('Show my area') < nearby.indexOf('<RealMap area={location.area}'));
  const badge = await readFile(new URL('../src/SelfAreaBadge.tsx', import.meta.url), 'utf8'); assert.match(badge, /size=\{64\}/);
  const app = await readFile(new URL('../App.tsx', import.meta.url), 'utf8'); assert.match(app, /selfAreaPreview = __DEV__ && Platform\.OS === 'web'/);
  const fixture = await readFile(new URL('../src/SelfAreaPreview.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(fixture, /locationDriver|\.permission\(|\.start\(|backend|session\.user/); assert.match(fixture, /FICTIONAL AREA/);
});
test('enlarged avatars keep explicit vector dimensions, not percentage sizing or scaled bitmap images', async () => {
  const source = await readFile(new URL('../src/components.tsx', import.meta.url), 'utf8');
  const avatar = source.slice(source.indexOf('export function Avatar('), source.indexOf('export function AvatarPicker'));
  assert.equal(avatar.match(/Svg width=\{size\} height=\{size\} viewBox="0 0 80 80"/g)?.length, 2);
  assert.doesNotMatch(avatar, /width="100%"|Image|\.png|\.jpg|scale\(/);
});
