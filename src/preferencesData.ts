export type Preferences = { version: 1; welcomed: boolean; reducedMotion: boolean };
export const DEFAULT_PREFERENCES: Preferences = { version: 1, welcomed: false, reducedMotion: false };
export function parsePreferences(value: string | null): Preferences {
  try {
    if (!value || value.length > 512) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(value);
    if (parsed?.version !== 1) return { ...DEFAULT_PREFERENCES };
    return { version: 1, welcomed: parsed.welcomed === true, reducedMotion: parsed.reducedMotion === true };
  } catch { return { ...DEFAULT_PREFERENCES }; }
}
export function encodePreferences(value: Preferences): string {
  return JSON.stringify({ version: 1, welcomed: value.welcomed === true, reducedMotion: value.reducedMotion === true });
}
