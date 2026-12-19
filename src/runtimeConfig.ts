// Public client configuration only. Never accept service-role keys here.
export function authConfiguration(url: string | undefined, key: string | undefined) {
  if (!url || !key || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  return { url, key };
}
export function mapStyleURL(style: string | undefined, key: string | undefined) {
  if (!style || !key || !/^[a-z0-9-]{1,80}$/.test(style) || !/^[A-Za-z0-9_-]{10,100}$/.test(key)) return null;
  return `https://api.maptiler.com/maps/${style}/style.json?key=${key}`;
}
export const MAP_USER_AGENT = 'LayMobile/0.3';
// The public starting view when approximate location is off.
export const MAP_CAMERA = { center: [72.8777, 19.076] as [number, number], zoom: 10.5, pitch: 0, bearing: 0 };
// Two closer geography zoom steps. This never changes location-cell precision or adds people pins.
export const MAP_MAX_ZOOM = 15;

export function safeServiceError(error: unknown): string {
  const e = error as { code?: string; status?: number; message?: string } | null;
  if (e?.status === 429 || e?.code === 'over_request_rate_limit' || e?.message === 'Too many actions. Wait a minute.') return 'A little breather—try again in a minute.';
  if (e?.status === 401 || e?.code === 'PGRST301' || e?.code === 'refresh_token_not_found') return 'Your session has expired. Sign out and sign in again.';
  if (e?.code === 'invalid_credentials') return 'Email or password was not accepted.';
  if (e?.code === 'email_not_confirmed') return 'Confirm your email before signing in.';
  if (e?.code === 'PGRST202') return 'The Lay database is not installed yet. Your account is safe; try again after setup.';
  const safe = ['That profile is unavailable.', 'That thread is unavailable.', 'That chat is unavailable.', 'Only the recipient can accept.', 'Wait until this request is accepted.', 'That alias or conversation already exists.', 'Check the submitted fields.', 'Reply limit reached.', 'Post limit reached.', 'Conversation limit reached.', 'Parent reply unavailable.', 'Only this persona can remove its own post.', 'Sign in again immediately before deleting your account.'];
  return e?.message && safe.includes(e.message) ? e.message : 'Could not complete this request. Check your connection and try again.';
}
