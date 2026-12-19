// Boundaries for later server/provider implementations. M1 uses only fixtures.
export type Visibility = { area: boolean; listening: boolean };
export type Region = 'west' | 'central' | 'east';
export type Zoom = 'wide' | 'district';
export type Cluster = { region: Region; label: string; countLabel: string; mood: string; source: 'mock'; privacy: 'aggregated' };
export type ClusterSeed = { region: Region; members: number; observedAt: number; expiresAt: number };
export type Track = { title: string; artist: string; art: 'dusk' | 'garden' | 'tide' };
export type PresenceStatus = 'available' | 'loading' | 'not-linked' | 'unavailable' | 'unauthorized' | 'forbidden' | 'rate-limited' | 'quota-exceeded' | 'stale' | 'paused' | 'private' | 'hidden' | 'offline';
export type Presence = {
  status: PresenceStatus; source: 'mock' | 'spotify'; confidence: 'limited' | 'none';
  privacy: 'hidden' | 'aggregate-only'; observedAt: number | null; expiresAt: number | null;
  track?: Track; retryAt?: number;
};
export type ProviderReply = { status: number; body?: unknown; retryAfter?: string; observedAt: number; expiresAt: number };
export interface SpotifyAdapter {
  readonly mode: 'mock' | 'live';
  playback(scenario: string, now: number): Promise<Presence>;
  disconnect(): Promise<void>;
}
export interface PresenceService { snapshot(now: number, visibility: Visibility): Promise<Presence> }
export interface GeospatialStore { groupedCells(zoom: Zoom, now: number): Promise<ClusterSeed[]> }
// Renderer gets only already-aggregated regions, never individual location events.
export interface MapRendererModel { source: 'illustration' | 'licensed-geography'; clusters: readonly Cluster[]; zoom: Zoom }
export type Thread = { id: string; alias: string; avatar: 'moon' | 'leaf' | 'star'; community: string; title: string; body: string; replies: number; reactions: number };
