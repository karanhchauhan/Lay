import { backend } from './backend';
import { projectNearbySnapshot, type NearbySnapshot } from './nearbyDiscovery';

// Backend deployed. Enable only in the controlled preview-nearby build for device QA.
export const NEARBY_BETA_ENABLED = process.env.EXPO_PUBLIC_NEARBY_ENABLED === 'true';
export async function publishNearby(cell: string): Promise<void> {
  if (!NEARBY_BETA_ENABLED || !backend) throw new Error('Nearby sharing is not available yet.');
  const { error } = await backend.rpc('lay_nearby_presence', { p_action: 'publish', p_cell: cell });
  if (error) throw new Error('Could not share your broad area. Try again later.');
}
export async function readNearby(cell: string, now = Date.now()): Promise<NearbySnapshot> {
  if (!NEARBY_BETA_ENABLED || !backend) throw new Error('Nearby sharing is not available yet.');
  const { data, error } = await backend.rpc('lay_nearby_presence', { p_action: 'list', p_cell: cell });
  if (error) throw new Error('Nearby people are unavailable. Try again later.');
  return projectNearbySnapshot(data, cell, now);
}
export async function leaveNearby(): Promise<void> {
  if (!NEARBY_BETA_ENABLED || !backend) return;
  await backend.rpc('lay_nearby_presence', { p_action: 'leave', p_cell: null });
}
