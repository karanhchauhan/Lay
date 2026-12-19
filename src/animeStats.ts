// Dashboard-only aggregation. No notes, dates, account identities or per-title progress leave this boundary.
export type StoryKind = 'ANIME' | 'MANGA';
export type StoryMetrics = {
  episodes: number; watchMinutes: number; episodesWithoutDuration: number;
  chapters: number; volumes: number; averageRating: number | null; ratedTitles: number;
  paused: number; planned: number; dropped: number;
  unknownProgressTitles: number; unknownVolumeTitles: number; formats: { label: string; count: number }[];
  origins: { label: string; count: number }[];
};
export type StoryRecord = {
  id: string; kind: StoryKind; status: string; score: number | null;
  units: number | null; volumes: number | null; duration: number | null; format: string; origin: string;
};
const FORMATS = ['TV','TV_SHORT','MOVIE','SPECIAL','OVA','ONA','MUSIC','MANGA','NOVEL','ONE_SHOT'];
const STATUSES = ['CURRENT','COMPLETED','PAUSED','REPEATING','PLANNING','DROPPED'];
const integer = (value: unknown, max: number, min = 0) => Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max ? Number(value) : null;
export function projectStoryMetrics(payload: unknown): StoryRecord[] {
  const rows = (payload as { data?: { Page?: { mediaList?: unknown } } } | null)?.data?.Page?.mediaList;
  if (!Array.isArray(rows) || rows.length > 50) return [];
  const records = new Map<string,StoryRecord>();
  for (const raw of rows) {
    const row = raw as { private?: unknown; status?: unknown; score?: unknown; progress?: unknown; progressVolumes?: unknown; media?: { id?: unknown; type?: unknown; isAdult?: unknown; duration?: unknown; format?: unknown; countryOfOrigin?: unknown; title?: { userPreferred?: unknown } } } | null;
    const media=row?.media;
    if (row?.private !== false || media?.isAdult !== false || !integer(media.id,2_147_483_647,1) || typeof media.title?.userPreferred!=='string' || !['ANIME','MANGA'].includes(String(media.type)) || !STATUSES.includes(String(row.status))) continue;
    const id=`anilist:${media.type}:${media.id}`, started=row.status!=='PLANNING';
    records.set(id,{id,kind:media.type as StoryKind,status:String(row.status),
      score:started&&typeof row.score==='number'&&Number.isFinite(row.score)&&row.score>0&&row.score<=100?row.score:null,
      units:started?integer(row.progress,100_000):0,volumes:started?integer(row.progressVolumes,100_000):0,
      duration:integer(media.duration,600,1),format:FORMATS.includes(String(media.format))?String(media.format):'UNKNOWN',
      origin:['JP','KR','CN','TW'].includes(String(media.countryOfOrigin))?String(media.countryOfOrigin):'OTHER'});
  }
  return [...records.values()];
}
export function aggregateStoryMetrics(rows: readonly StoryRecord[], kind: StoryKind): StoryMetrics {
  const entries=[...new Map(rows.filter(r=>r.kind===kind).map(r=>[r.id,r])).values()];
  const rated=entries.filter(r=>r.score!==null),formats=new Map<string,number>(),origins=new Map<string,number>();
  for(const row of entries){formats.set(row.format,(formats.get(row.format)??0)+1);
    // Country is an origin grouping, not a reliable Webtoon/reading-medium classifier.
    if(kind==='MANGA'&&['MANGA','ONE_SHOT'].includes(row.format))origins.set(row.origin,(origins.get(row.origin)??0)+1);
  }
  const originLabel:Record<string,string>={JP:'Manga · Japan',KR:'Manhwa · Korea',CN:'Manhua · China',TW:'Comics · Taiwan',OTHER:'Other origin'};
  const formatLabel:Record<string,string>={TV:'TV series',TV_SHORT:'Short series',MOVIE:'Films',SPECIAL:'Specials',OVA:'OVA',ONA:'ONA',MUSIC:'Music',MANGA:'Comics',NOVEL:'Novels',ONE_SHOT:'One-shots',UNKNOWN:'Unknown format'};
  return {
    episodes:kind==='ANIME'?entries.reduce((sum,r)=>sum+(r.units??0),0):0,
    watchMinutes:kind==='ANIME'?entries.reduce((sum,r)=>sum+(r.duration===null?0:(r.units??0)*r.duration),0):0,
    episodesWithoutDuration:kind==='ANIME'?entries.reduce((sum,r)=>sum+(r.duration===null?(r.units??0):0),0):0,
    chapters:kind==='MANGA'?entries.reduce((sum,r)=>sum+(r.units??0),0):0,
    volumes:kind==='MANGA'?entries.reduce((sum,r)=>sum+(r.volumes??0),0):0,
    averageRating:rated.length>=5?Math.round(rated.reduce((sum,r)=>sum+r.score!,0)/rated.length*10)/10:null,ratedTitles:rated.length,
    paused:entries.filter(r=>r.status==='PAUSED').length,planned:entries.filter(r=>r.status==='PLANNING').length,dropped:entries.filter(r=>r.status==='DROPPED').length,
    formats:[...formats].sort((a,b)=>b[1]-a[1]).map(([label,count])=>({label:formatLabel[label],count})),
    origins:[...origins].sort((a,b)=>b[1]-a[1]).map(([label,count])=>({label:originLabel[label],count})),
    unknownProgressTitles:entries.filter(r=>r.status!=='PLANNING'&&r.units===null).length,
    unknownVolumeTitles:kind==='MANGA'?entries.filter(r=>r.status!=='PLANNING'&&r.volumes===null).length:0,
  };
}

// Unknown values stay unknown; zero is shown only when at least one started title has a known counter.
export function storyProgressValues(stats: StoryMetrics | undefined, loaded: number) {
  if(!stats)return {episodes:null,watchMinutes:null,chapters:null,volumes:null};
  const started=loaded-stats.planned,known=stats.unknownProgressTitles<started;
  return {episodes:known?stats.episodes:null,chapters:known?stats.chapters:null,
    watchMinutes:known&&(stats.episodes===0||stats.episodes>stats.episodesWithoutDuration)?stats.watchMinutes:null,
    volumes:stats.unknownVolumeTitles<started?stats.volumes:null};
}
