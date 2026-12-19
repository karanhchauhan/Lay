import * as SecureStore from 'expo-secure-store';
import { encodePreferences, parsePreferences, type Preferences } from './preferencesData';
const KEY = 'lay.preferences.v1';
export async function loadPreferences() { return parsePreferences(await SecureStore.getItemAsync(KEY)); }
export async function storePreferences(value: Preferences | null) {
  if (value) await SecureStore.setItemAsync(KEY, encodePreferences(value), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  else await SecureStore.deleteItemAsync(KEY);
}
