import { AVATARS, type AvatarKind } from './catalog.ts';
import { assertPublicPayload } from './domain.ts';
import { areaCenter, type CoarseArea } from './nearbyLocation.ts';

export const NEARBY_MIN_GROUP = 10;
export const NEARBY_TTL = 120_000;
const STEP = .05; // Public sharing is about 5.5 km north/south, not the owner's 1 km cell.
export type NearbyPerson = { alias: string; avatar: AvatarKind };
export type NearbySnapshot = { cell: string; people: NearbyPerson[]; expiresAt: number };

export function publicAreaCell(area: CoarseArea | null, now: number): string | null {
  if (!area || !/^area2:\d+:\d+$/.test(area.cell) || !Number.isSafeInteger(area.observedAt) || !Number.isSafeInteger(area.expiresAt) || area.observedAt > now || area.expiresAt <= now || area.expiresAt - area.observedAt > NEARBY_TTL) return null;
  try {
    const [longitude, latitude] = areaCenter(area);
    const row = Math.floor((latitude + 90) / STEP);
    const columns = Math.floor(360 * Math.cos(((row + .5) * STEP - 90) * Math.PI / 180) / STEP);
    const col = Math.min(columns - 1, Math.floor((longitude + 180) / 360 * columns));
    return `broad1:${row}:${col}`;
  } catch { return null; }
}

export function broadAreaCenter(cell: string): [number, number] | null {
  const match = /^broad1:(\d{1,4}):(\d{1,5})$/.exec(cell);
  if (!match) return null;
  const row = Number(match[1]), col = Number(match[2]);
  if (row < 100 || row >= 3500) return null;
  const latitude = (row + .5) * STEP - 90;
  const columns = Math.floor(360 * Math.cos(latitude * Math.PI / 180) / STEP);
  if (col >= columns) return null;
  return [(col + .5) / columns * 360 - 180, latitude];
}

export function projectNearbySnapshot(payload: unknown, requestedCell: string, now: number): NearbySnapshot {
  assertPublicPayload(payload);
  const value = payload as { cell?: unknown; people?: unknown; expiresAt?: unknown } | null;
  if (!broadAreaCenter(requestedCell) || value?.cell !== requestedCell || !Array.isArray(value.people) || value.people.length > 24 || !Number.isSafeInteger(value.expiresAt) || Number(value.expiresAt) <= now || Number(value.expiresAt) > now + NEARBY_TTL) throw new Error('Nearby sharing is unavailable.');
  const seen = new Set<string>();
  const people = value.people.map(raw => {
    const item = raw as Record<string, unknown> | null;
    if (!item || typeof item.alias !== 'string' || !/^[a-z][a-z0-9._]{2,23}$/.test(item.alias) || seen.has(item.alias) || !AVATARS.includes(item.avatar as AvatarKind) || Object.keys(item).some(key => !['alias', 'avatar'].includes(key))) throw new Error('Nearby sharing is unavailable.');
    seen.add(item.alias);
    return { alias: item.alias, avatar: item.avatar as AvatarKind };
  });
  // An empty result is allowed when fewer than ten eligible, unblocked people share.
  if (people.length > 0 && people.length < NEARBY_MIN_GROUP - 1) throw new Error('Nearby sharing is unavailable.');
  return { cell: requestedCell, people, expiresAt: Number(value.expiresAt) };
}

// Pure presentation geometry, unrelated to anyone's fix. Reordered each two-minute window.
// Never export these illustrative slots as a presence or location payload.
export function nearbyDisplaySlots(cell: string, people: readonly NearbyPerson[], now: number): { person: NearbyPerson; center: [number, number] }[] {
  const center = broadAreaCenter(cell);
  if (!center) return [];
  const latitudeRadians = center[1] * Math.PI / 180;
  const rotation = Math.floor(now / NEARBY_TTL) * 1.47;
  return people.slice(0, 24).map((person, index) => {
    const angle = rotation + index * 2.399963229728653;
    const radius = .006 + (index % 4) * .003;
    return { person, center: [center[0] + Math.cos(angle) * radius / Math.cos(latitudeRadians), center[1] + Math.sin(angle) * radius] };
  });
}
