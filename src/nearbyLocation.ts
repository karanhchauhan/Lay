// Only this boundary handles a device fix. Raw fixes never enter React state,
// network payloads, persistence, analytics or error messages.
export type CoarseArea = { cell: string; observedAt: number; expiresAt: number };
export type LocationPhase = 'off' | 'requesting' | 'locating' | 'ready' | 'denied' | 'precision-needed' | 'unavailable' | 'expired';
export type LocationState = { phase: LocationPhase; area: CoarseArea | null };
// A system permission sheet may background Android's activity for a moment.
// The explicit request may finish on return, but an active watch never may.
export function stopOnBackground(phase: LocationPhase) { return phase !== 'requesting'; }
export type LocationDriver = {
  permission: () => Promise<boolean | 'precision-needed'>;
  watch: (receive: (area: CoarseArea) => void, fail: (denied?: boolean) => void) => Promise<() => void>;
};
const STEP = .01; // Approximately 1.1 km neighbourhoods for the owner's LOCAL map only.
export const AREA_TTL = 120_000;
export function coarseArea(latitude: number, longitude: number, accuracy: number | null, timestamp: number, now: number): CoarseArea | null {
  if (![latitude, longitude, timestamp, now].every(Number.isFinite) || Math.abs(latitude) >= 85 || longitude < -180 || longitude > 180 || accuracy === null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1000 || timestamp < now - 60_000 || timestamp > now + 30_000) return null;
  const row = Math.floor((latitude + 90) / STEP);
  const mid = (row + .5) * STEP - 90;
  const columns = Math.floor(360 * Math.cos(mid * Math.PI / 180) / STEP);
  const col = Math.min(columns - 1, Math.floor((longitude + 180) / 360 * columns));
  return { cell: `area2:${row}:${col}`, observedAt: now, expiresAt: now + AREA_TTL };
}
function readCell(area: CoarseArea) {
  const match = /^area([12]):(\d+):(\d+)$/.exec(area.cell);
  if (!match) throw new Error('Invalid approximate area.');
  // Existing area1 values keep their old 5 km meaning until their transient expiry.
  const step = match[1] === '1' ? .05 : STEP;
  const row = Number(match[2]), col = Number(match[3]);
  const latitude = (row + .5) * step - 90;
  const columns = Math.floor(360 * Math.cos(latitude * Math.PI / 180) / step);
  if (Math.abs(latitude) >= 85 || col >= columns) throw new Error('Invalid approximate area.');
  return { center: [(col + .5) / columns * 360 - 180, latitude] as [number, number], step, columns };
}
export function areaCenter(area: CoarseArea): [number, number] { return readCell(area).center; }
export function areaBounds(area: CoarseArea): [[number, number], [number, number]] {
  const { center: [x, y], step, columns } = readCell(area);
  return [[x - 180 / columns, y - step / 2], [x + 180 / columns, y + step / 2]];
}
export class NearbySession {
  private generation = 0;
  private cancel: (() => void) | undefined;
  private expiry: ReturnType<typeof setTimeout> | undefined;
  private driver: LocationDriver;
  private emit: (state: LocationState) => void;
  private now: () => number;
  private inForeground: () => boolean;
  constructor(driver: LocationDriver, emit: (state: LocationState) => void, now = Date.now, inForeground = () => true) { this.driver = driver; this.emit = emit; this.now = now; this.inForeground = inForeground; }
  stop(phase: LocationPhase = 'off') {
    this.generation++; this.cancel?.(); this.cancel = undefined;
    clearTimeout(this.expiry); this.emit({ phase, area: null });
  }
  async start() {
    this.stop('requesting'); const version = this.generation;
    try {
      const allowed = await this.driver.permission();
      if (version !== this.generation) return;
      // Android can briefly background the activity while its permission sheet is up.
      // Never start a GPS watch if the user actually remains outside lay.
      if (!this.inForeground()) { this.stop(); return; }
      if (allowed === 'precision-needed') { this.stop('precision-needed'); return; }
      if (!allowed) { this.stop('denied'); return; }
      this.emit({ phase: 'locating', area: null });
      this.expiry = setTimeout(() => this.stop('unavailable'), 60_000);
      const cancel = await this.driver.watch(area => {
        if (version !== this.generation) return;
        const remaining = area.expiresAt - this.now();
        if (remaining <= 0 || remaining > AREA_TTL) return;
        clearTimeout(this.expiry); this.emit({ phase: 'ready', area });
        this.expiry = setTimeout(() => this.stop('expired'), remaining);
      }, denied => { if (version === this.generation) this.stop(denied ? 'denied' : 'unavailable'); });
      if (version !== this.generation) cancel(); else this.cancel = cancel;
    } catch { if (version === this.generation) this.stop('unavailable'); }
  }
}
