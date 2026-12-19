import { coarseArea, type LocationDriver } from './nearbyLocation';
export const locationDriver: LocationDriver = {
  async permission() {
    if (!window.isSecureContext || !navigator.geolocation) throw new Error('Location unavailable.');
    return true; // The browser prompts only inside watchPosition after in-app consent.
  },
  async watch(receive, fail) {
    let last = 0;
    const id = navigator.geolocation.watchPosition(fix => {
      const now = Date.now(); if (now - last < 30_000) return;
      const area = coarseArea(fix.coords.latitude, fix.coords.longitude, fix.coords.accuracy, fix.timestamp, now);
      if (area) { last = now; receive(area); }
    }, error => fail(error.code === 1), { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 });
    return () => navigator.geolocation.clearWatch(id);
  },
};
