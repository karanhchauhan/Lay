import * as Location from 'expo-location';
import { coarseArea, type LocationDriver } from './nearbyLocation';
export const locationDriver: LocationDriver = {
  async permission() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return false;
    // Android's Approximate-only grant cannot support an honest 1 km area badge.
    if (permission.android?.accuracy === 'coarse') return 'precision-needed';
    return true;
  },
  async watch(receive, fail) {
    let stopped = false;
    const accept = (fix: Location.LocationObject) => {
      if (stopped) return false;
      const now = Date.now();
      const area = coarseArea(fix.coords.latitude, fix.coords.longitude, fix.coords.accuracy, fix.timestamp, now);
      if (area) { receive(area); return true; }
      return false;
    };
    // A recent cached fix can place the private avatar quickly, even indoors.
    // The adapter still rejects anything older than a minute or worse than 1 km.
    void Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 1000 }).then(fix => { if (fix) accept(fix); }).catch(() => {});
    // Network-assisted Balanced can arrive before GPS High indoors. Keep High
    // watch updates for a fresh fix, without ever exporting the raw coordinates.
    void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: true })
      .then(fix => { if (!accept(fix) && !stopped) void Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: true }).then(accept).catch(() => {}); })
      .catch(() => {});
    const watchError = () => {
      // A GPS watch may fail indoors while the one-shot/network fix still works.
      // Only permission revocation stops immediately; otherwise the session timeout applies.
      void Location.getForegroundPermissionsAsync().then(permission => { if (!stopped && !permission.granted) fail(true); }).catch(() => {});
    };
    let subscription: Location.LocationSubscription | undefined;
    try { subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 30_000, distanceInterval: 100, mayShowUserSettingsDialog: true }, accept, watchError); }
    catch { watchError(); }
    return () => { stopped = true; subscription?.remove(); };
  },
};
