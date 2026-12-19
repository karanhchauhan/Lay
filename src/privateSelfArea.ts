import { areaCenter, AREA_TTL, type CoarseArea } from './nearbyLocation.ts';

// Local map presentation only. Never include this derived centre in social payloads.
export function privateAreaCenter(area: CoarseArea | null | undefined, now: number): [number, number] | null {
  if (!area || !Number.isFinite(now) || !Number.isSafeInteger(area.observedAt) || !Number.isSafeInteger(area.expiresAt)
    || area.observedAt > now || area.expiresAt <= now || area.expiresAt <= area.observedAt
    || area.expiresAt - area.observedAt > AREA_TTL) return null;
  try { return areaCenter(area); } catch { return null; }
}
