import { encodePreferences, parsePreferences, type Preferences } from './preferencesData';
const KEY = 'lay.preferences.v1';
// Browser is a development preview only. Never store identities, messages,
// posts, tokens, playback or location in localStorage.
export async function loadPreferences() { return parsePreferences(globalThis.localStorage.getItem(KEY)); }
export async function storePreferences(value: Preferences | null) {
  if (value) globalThis.localStorage.setItem(KEY, encodePreferences(value));
  else globalThis.localStorage.removeItem(KEY);
}
