type Store = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void>; removeItem(key: string): Promise<void> };
type Manifest = { id: string; count: number };
function manifest(value: string | null): Manifest | null {
  try { const m = JSON.parse(value ?? 'null'); return m && /^[a-z0-9-]+$/.test(m.id) && Number.isInteger(m.count) && m.count > 0 && m.count <= 128 ? m : null; } catch { return null; }
}
// Small encrypted chunks avoid native secure-storage size limits. Commit the
// manifest last, so interrupted writes never replace a valid session with half one.
export function chunkStorage(store: Store, unique: () => string): Store {
  let queue = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => { const result = queue.then(task); queue = result.then(() => {}, () => {}); return result; };
  const clean = async (key: string, m: Manifest | null) => { if (m) await Promise.all(Array.from({ length: m.count }, (_, i) => store.removeItem(`${key}.${m.id}.${i}`))); };
  return {
    getItem: key => serial(async () => { const m = manifest(await store.getItem(key)); if (!m) return null; const parts = await Promise.all(Array.from({ length: m.count }, (_, i) => store.getItem(`${key}.${m.id}.${i}`))); return parts.some(p => p === null) ? null : parts.join(''); }),
    setItem: (key, value) => serial(async () => {
      if (!value.length || value.length > 51_200) throw new Error('Session storage size exceeded.');
      const previous = manifest(await store.getItem(key)); const characters = Array.from(value); const parts: string[] = [];
      for (let i = 0; i < characters.length; i += 400) parts.push(characters.slice(i, i + 400).join(''));
      const next = { id: unique(), count: parts.length };
      try { for (let i = 0; i < next.count; i++) await store.setItem(`${key}.${next.id}.${i}`, parts[i]); await store.setItem(key, JSON.stringify(next)); }
      catch { await clean(key, next).catch(() => {}); throw new Error('Secure session storage unavailable.'); }
      await clean(key, previous).catch(() => {});
    }),
    removeItem: key => serial(async () => { const m = manifest(await store.getItem(key)); await store.removeItem(key); await clean(key, m); }),
  };
}
