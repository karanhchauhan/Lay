// Browser preview sessions are memory-only. Only a short-lived PKCE verifier
// survives a same-tab email redirect; access/refresh tokens never go to disk.
const memory = new Map<string, string>();
export const sessionStorage = {
  async getItem(key: string) {
    if (!key.endsWith('-code-verifier')) return memory.get(key) ?? null;
    try { const item = JSON.parse(window.sessionStorage.getItem(key) ?? 'null'); if (item && item.expires > Date.now()) return String(item.value); window.sessionStorage.removeItem(key); } catch { /* no token logging */ }
    return null;
  },
  async setItem(key: string, value: string) {
    if (key.endsWith('-code-verifier')) window.sessionStorage.setItem(key, JSON.stringify({ value, expires: Date.now() + 10 * 60_000 }));
    else memory.set(key, value);
  },
  async removeItem(key: string) { memory.delete(key); if (key.endsWith('-code-verifier')) window.sessionStorage.removeItem(key); },
};
