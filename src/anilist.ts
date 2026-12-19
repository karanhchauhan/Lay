import { comparePicks, type Pick } from './matchCards.ts';
import { aggregateStoryMetrics, projectStoryMetrics, type StoryMetrics, type StoryRecord } from './animeStats.ts';
export const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
export const ANILIST_TTL = 5 * 60_000;
export const ANILIST_QUERY = `query LayPublicTaste($name:String!,$type:MediaType!,$page:Int!){
  User(name:$name){name}
  Page(page:$page,perPage:50){pageInfo{hasNextPage}
    mediaList(userName:$name,type:$type,sort:[SCORE_DESC,MEDIA_ID]){
      private status score(format:POINT_100) media{id type isAdult genres title{userPreferred}}
    }
  }
}`;
// Opt-in dashboard only; pair comparison never requests individual progress or reading metadata.
export const ANILIST_DASHBOARD_QUERY = ANILIST_QUERY.replace('LayPublicTaste','LayPublicDashboard').replace('private status score','private status progress progressVolumes score').replace('isAdult genres','isAdult duration format countryOfOrigin genres').replace('title{userPreferred}', 'title{userPreferred} coverImage{medium}');
export type OwnerTopTitle = { id: number; kind: AnimeKind; title: string; coverUrl: string | null; score: number };
// Owner dashboard only. This is never used for nearby matching, cards or Threads.
export function projectOwnerTopTitles(payload: unknown): OwnerTopTitle[] {
  const entries = (payload as { data?: { Page?: { mediaList?: unknown } } } | null)?.data?.Page?.mediaList;
  if (!Array.isArray(entries)) return [];
  const titles: OwnerTopTitle[] = [];
  for (const value of entries.slice(0, 50)) {
    const item = value as { private?: unknown; status?: unknown; score?: unknown; media?: { id?: unknown; type?: unknown; isAdult?: unknown; title?: { userPreferred?: unknown }; coverImage?: { medium?: unknown } } } | null;
    const media = item?.media;
    if (item?.private !== false || media?.isAdult !== false || !['CURRENT', 'COMPLETED', 'PAUSED', 'REPEATING'].includes(String(item.status)) || !['ANIME', 'MANGA'].includes(String(media.type)) || !Number.isSafeInteger(media.id) || Number(media.id) <= 0 || typeof item.score !== 'number' || !Number.isFinite(item.score) || item.score < 70 || item.score > 100) continue;
    const title = typeof media.title?.userPreferred === 'string' ? media.title.userPreferred.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, 80) : '';
    if (!title) continue;
    const image = media.coverImage?.medium;
    let coverUrl: string | null = null;
    if (typeof image === 'string' && image.length < 300) {
      try { const url = new URL(image); if (url.protocol === 'https:' && ['s3.anilist.co', 's4.anilist.co'].includes(url.hostname) && !url.username && !url.password) coverUrl = url.toString(); } catch { /* no remote image for malformed data */ }
    }
    titles.push({ id: Number(media.id), kind: media.type as AnimeKind, title, coverUrl, score: item.score });
  }
  return titles;
}
export type AnimeKind = 'ANIME' | 'MANGA';
export type AnimePick = Pick & { kind: AnimeKind; genres?: string[] };
export type AnimeSummary = { kind: AnimeKind; loaded: number; completed: number; inProgress: number; metrics?: StoryMetrics };
export type AnimeLibrary = { source: 'anilist-public'; items: AnimePick[]; summary?: AnimeSummary[]; checked: number; partial: boolean; observedAt: number; expiresAt: number };
export type AnimeComparison = { source: 'anilist-public'; score: number | null; shared: AnimePick[]; sharedGenres: string[]; rows: { kind: AnimeKind; left: number; right: number; shared: number; union: number; score: number | null }[]; partial: boolean; expiresAt: number };
const GENRES = ['Action','Adventure','Comedy','Drama','Ecchi','Fantasy','Horror','Mahou Shoujo','Mecha','Music','Mystery','Psychological','Romance','Sci-Fi','Slice of Life','Sports','Supernatural','Thriller'];
type PublicEntry = { id: string; kind: AnimeKind; status: string };
export class AniListError extends Error {
  kind: 'invalid' | 'not-found' | 'unavailable' | 'rate-limited'; retryAt?: number;
  constructor(kind: AniListError['kind'], retryAt?: number) {
    super({ invalid: 'Use an AniList username, without a link or email address.', 'not-found': 'That public list could not be found. Check the username and its list privacy.', unavailable: 'AniList is unavailable right now. Please try again later.', 'rate-limited': 'AniList needs a pause. Try again after the cooldown.' }[kind]);
    this.kind = kind; this.retryAt = retryAt;
  }
}
export function aniListUsername(value: string) {
  const name = value.trim();
  if (!/^[a-z0-9_.-]{2,40}$/i.test(name)) throw new AniListError('invalid');
  return name;
}
export function projectAnimePage(payload: unknown) {
  const raw = payload as { errors?: unknown; data?: { User?: { name?: unknown }; Page?: { pageInfo?: { hasNextPage?: unknown }; mediaList?: unknown[] } } } | null;
  if (raw?.errors || !raw?.data?.User || typeof raw.data.User.name !== 'string') throw new AniListError('not-found');
  const page = raw.data.Page;
  if (!page || !Array.isArray(page.mediaList) || page.mediaList.length > 50 || typeof page.pageInfo?.hasNextPage !== 'boolean') throw new AniListError('unavailable');
  const items: AnimePick[] = [], entries: PublicEntry[] = [];
  for (const value of page.mediaList) {
    const entry = value as { private?: unknown; status?: unknown; score?: unknown; media?: { id?: unknown; type?: unknown; isAdult?: unknown; genres?: unknown; title?: { userPreferred?: unknown } } } | null;
    const media = entry?.media;
    if (entry?.private !== false || !['CURRENT','COMPLETED','PAUSED','REPEATING','PLANNING','DROPPED'].includes(String(entry.status)) || media?.isAdult !== false || !Number.isSafeInteger(media.id) || Number(media.id) <= 0 || !['ANIME','MANGA'].includes(String(media.type)) || typeof media.title?.userPreferred !== 'string') continue;
    const id = `anilist:${media.type}:${media.id}`, kind = media.type as AnimeKind;
    entries.push({ id, kind, status: String(entry.status) });
    if (!['CURRENT','COMPLETED','PAUSED','REPEATING'].includes(String(entry.status)) || typeof entry.score !== 'number' || !Number.isFinite(entry.score) || entry.score < 70 || entry.score > 100) continue;
    const title = media.title.userPreferred.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, 80);
    const genres = Array.isArray(media.genres) ? [...new Set(media.genres.filter((g):g is string=>typeof g==='string'&&GENRES.includes(g)))].slice(0,8) : [];
    if (title) items.push({ id, title, kind, ...(genres.length ? { genres } : {}) });
  }
  return { items, entries, checked: page.mediaList.length, hasNext: page.pageInfo.hasNextPage };
}
export class AniListClient {
  private fetcher: typeof fetch; private now: () => number; private cooldown = 0; private nextRequest = 0;
  private pause: (ms: number, signal: AbortSignal) => Promise<void>;
  constructor(fetcher: typeof fetch = fetch, now = Date.now, pause = abortablePause) { this.fetcher = fetcher; this.now = now; this.pause = pause; }
  async readLibrary(username: string, signal: AbortSignal): Promise<AnimeLibrary> {
    return this.readPublicData(username,signal,false);
  }
  async readDashboard(username: string, signal: AbortSignal): Promise<AnimeLibrary> {
    return this.readPublicData(username,signal,true);
  }
  private async readPublicData(username: string, signal: AbortSignal, dashboard: boolean): Promise<AnimeLibrary> {
    const name = aniListUsername(username);
    if (this.now() < this.cooldown) throw new AniListError('rate-limited', this.cooldown);
    const items = new Map<string, AnimePick>(), entries = new Map<string,PublicEntry>(), metrics = new Map<string,StoryRecord>(); let checked = 0, partial = false;
    for (const type of ['ANIME','MANGA'] as const) for (let page = 1; page <= 2; page++) {
      signal.throwIfAborted();
      if (this.now() < this.cooldown) throw new AniListError('rate-limited', this.cooldown);
      await this.pause(Math.max(0, this.nextRequest - this.now()), signal);
      signal.throwIfAborted(); this.nextRequest = this.now() + 2100;
      const controller = new AbortController(), abort = () => controller.abort();
      signal.addEventListener('abort', abort, { once: true }); const timer = setTimeout(abort, 12_000);
      try {
        const response = await this.fetcher(ANILIST_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: dashboard ? ANILIST_DASHBOARD_QUERY : ANILIST_QUERY, variables: { name, type, page } }), signal: controller.signal, cache: 'no-store' });
        if (response.status === 429) {
          const seconds = Number(response.headers.get('Retry-After'));
          const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
          this.cooldown = Math.max(this.now() + (Number.isFinite(seconds) && seconds > 0 ? Math.max(60, seconds) : 60) * 1000, Number.isFinite(reset) ? reset : 0);
          throw new AniListError('rate-limited', this.cooldown);
        }
        if ([401,403,404].includes(response.status)) throw new AniListError('not-found');
        if (!response.ok) throw new AniListError('unavailable');
        const payload:unknown=await response.json(), value = projectAnimePage(payload);
        if(dashboard)for(const record of projectStoryMetrics(payload))if(record.kind===type)metrics.set(record.id,record);
        if (response.headers.get('X-RateLimit-Remaining') === '0') {
          const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
          this.cooldown = Number.isFinite(reset) && reset > this.now() ? reset : this.now() + 60_000;
        }
        signal.throwIfAborted(); checked += value.checked;
        for (const item of value.items) if (item.kind === type) items.set(item.id, item);
        for (const item of value.entries) if (item.kind === type) entries.set(item.id,item);
        if (!value.hasNext) break;
        if (page === 2) partial = true;
      } catch (error) {
        if (signal.aborted) throw error;
        if (error instanceof AniListError) throw error;
        throw new AniListError('unavailable');
      } finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
    }
    const now = this.now();
    const summary = (['ANIME','MANGA'] as const).map(kind=>{const rows=[...entries.values()].filter(e=>e.kind===kind);return {kind,loaded:rows.length,completed:rows.filter(e=>e.status==='COMPLETED').length,inProgress:rows.filter(e=>['CURRENT','REPEATING'].includes(e.status)).length,...(dashboard?{metrics:aggregateStoryMetrics([...metrics.values()],kind)}:{})};});
    return { source: 'anilist-public', items: [...items.values()], summary, checked, partial, observedAt: now, expiresAt: now + ANILIST_TTL };
  }
}
function abortablePause(ms: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve,reject) => {
    const cancel = () => { clearTimeout(timer); signal.removeEventListener('abort',cancel); reject(new Error('Cancelled.')); };
    const timer = setTimeout(() => { signal.removeEventListener('abort',cancel); resolve(); },ms);
    signal.addEventListener('abort',cancel,{once:true});
  });
}
export function compareAnimeLibraries(left: AnimeLibrary, right: AnimeLibrary, now: number): AnimeComparison {
  if (![left,right].every(value => value.source === 'anilist-public' && value.expiresAt > now && value.observedAt <= now && value.expiresAt - value.observedAt <= ANILIST_TTL)) throw new AniListError('unavailable');
  const partial = left.partial || right.partial;
  const rows = (['ANIME','MANGA'] as const).map(kind => {
    const a = left.items.filter(item => item.kind === kind), b = right.items.filter(item => item.kind === kind), compared = comparePicks(a,b);
    return { kind, left: a.length, right: b.length, shared: compared.shared.length, union: compared.union, score: partial ? null : compared.score };
  });
  const scored = rows.filter(row => row.score !== null), rightIDs = new Set(right.items.map(item => item.id));
  const leftGenres = new Set(left.items.flatMap(item=>item.genres??[])), rightGenres = new Set(right.items.flatMap(item=>item.genres??[]));
  return { source: 'anilist-public', score: !partial && scored.length ? Math.round(scored.reduce((sum,row) => sum + row.score!,0) / scored.length) : null,
    sharedGenres: GENRES.filter(g=>leftGenres.has(g)&&rightGenres.has(g)),
    shared: left.items.filter(item => rightIDs.has(item.id)), rows, partial, expiresAt: Math.min(left.expiresAt,right.expiresAt) };
}
export const aniListClient = new AniListClient();

export function animeDashboard(library: AnimeLibrary, now: number) {
  if (library.expiresAt<=now || library.observedAt>now || library.expiresAt-library.observedAt>ANILIST_TTL) throw new AniListError('unavailable');
  return (['ANIME','MANGA'] as const).map(kind=>{
    const picks=[...new Map(library.items.filter(p=>p.kind===kind).map(p=>[p.id,p])).values()];
    const counts=new Map<string,number>();for(const pick of picks)for(const genre of new Set(pick.genres??[]))if(GENRES.includes(genre))counts.set(genre,(counts.get(genre)??0)+1);
    const summary=library.summary?.find(row=>row.kind===kind);
    return {kind,liked:picks.length,loaded:summary?.loaded??picks.length,completed:summary?.completed??null,inProgress:summary?.inProgress??null,
      genres:[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5).map(([label,count])=>({label,count})),partial:library.partial};
  });
}
export function richAnimeDashboard(library: AnimeLibrary, now: number) {
  return animeDashboard(library,now).map(row=>({...row,metrics:library.summary?.find(value=>value.kind===row.kind)?.metrics}));
}
