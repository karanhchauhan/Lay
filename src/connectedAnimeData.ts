import type {StoryDashboardRow} from './storyDashboardModel';
export type ConnectedAnimeSnapshot={source:'anilist-connected';rows:StoryDashboardRow[];observedAt:number;expiresAt:number};
const genres=['Action','Adventure','Comedy','Drama','Ecchi','Fantasy','Horror','Mahou Shoujo','Mecha','Music','Mystery','Psychological','Romance','Sci-Fi','Slice of Life','Sports','Supernatural','Thriller'];
const formats=['TV series','Short series','Films','Specials','OVA','ONA','Music','Comics','Novels','One-shots','Unknown format'];
const origins=['Manga · Japan','Manhwa · Korea','Manhua · China','Comics · Taiwan','Other origin'];
export function projectConnectedAnime(payload:unknown,now:number):ConnectedAnimeSnapshot{
 const p=payload as Record<string,any>;
 // The Edge server and an Android phone can differ by a few seconds. The
 // server's five-minute window remains authoritative; local cache is capped.
 if(p?.source!=='anilist-connected'||!Array.isArray(p.rows)||p.rows.length!==2||!Number.isSafeInteger(p.observedAt)||!Number.isSafeInteger(p.expiresAt)||p.observedAt>now+60_000||p.expiresAt<=now||p.expiresAt<=p.observedAt||p.expiresAt-p.observedAt>300000)throw new Error('This dashboard is unavailable or expired.');
 const integer=(v:unknown,max=100)=>{if(!Number.isSafeInteger(v)||Number(v)<0||Number(v)>max)throw new Error('This dashboard is unavailable.');return Number(v);};
 const list=(raw:unknown,allowed:string[],max:number)=>{
  if(!Array.isArray(raw)||raw.length>max)throw new Error('This dashboard is unavailable.');
  const seen=new Set<string>();return raw.map(r=>{if(typeof r?.label!=='string'||!allowed.includes(r.label)||seen.has(r.label))throw new Error('This dashboard is unavailable.');seen.add(r.label);return {label:r.label,count:integer(r.count)};});
 };
 const rows=p.rows.map((r:any):StoryDashboardRow=>{
  if(!['ANIME','MANGA'].includes(r?.kind)||typeof r.partial!=='boolean'||!r.metrics)throw new Error('This dashboard is unavailable.');
  const s=r.metrics,loaded=integer(r.loaded),ratedTitles=integer(s.ratedTitles),averageRating=s.averageRating;
  if(averageRating!==null&&(!Number.isFinite(averageRating)||averageRating<=0||averageRating>100||ratedTitles<5))throw new Error('This dashboard is unavailable.');
  const completed=integer(r.completed),inProgress=integer(r.inProgress),paused=integer(s.paused),planned=integer(s.planned),dropped=integer(s.dropped),liked=integer(r.liked);
  if(completed+inProgress+paused+planned+dropped!==loaded||liked>loaded||ratedTitles>loaded)throw new Error('This dashboard is unavailable.');
  const topTitles=(r.topTitles??[]) as unknown;
  if(!Array.isArray(topTitles)||topTitles.length>10)throw new Error('This dashboard is unavailable.');
  const safeTitles=topTitles.map((item:any)=>{
   if(typeof item?.title!=='string'||!item.title.trim()||item.title.length>80||/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(item.title))throw new Error('This dashboard is unavailable.');
   let coverUrl:string|null=null;
   if(item.coverUrl!==null&&item.coverUrl!==undefined){
    if(typeof item.coverUrl!=='string'||item.coverUrl.length>300)throw new Error('This dashboard is unavailable.');
    try{const url=new URL(item.coverUrl);if(url.protocol!=='https:'||!['s3.anilist.co','s4.anilist.co'].includes(url.hostname)||url.username||url.password)throw new Error();coverUrl=url.toString();}catch{throw new Error('This dashboard is unavailable.');}
   }
   return {title:item.title,coverUrl};
  });
  return {kind:r.kind,loaded,liked,completed,inProgress,partial:r.partial,genres:list(r.genres,genres,5),topTitles:safeTitles,metrics:{
   episodes:integer(s.episodes,10_000_000),watchMinutes:integer(s.watchMinutes,6_000_000_000),episodesWithoutDuration:integer(s.episodesWithoutDuration,10_000_000),
   chapters:integer(s.chapters,10_000_000),volumes:integer(s.volumes,10_000_000),ratedTitles,averageRating,paused,planned,dropped,
   unknownProgressTitles:integer(s.unknownProgressTitles),unknownVolumeTitles:integer(s.unknownVolumeTitles),formats:list(s.formats,formats,11),origins:list(s.origins,origins,5)}};
 });
 if(new Set(rows.map(r=>r.kind)).size!==2)throw new Error('This dashboard is unavailable.');
 return {source:'anilist-connected',rows,observedAt:Math.min(p.observedAt,now),expiresAt:Math.min(p.expiresAt,now+300000)};
}
