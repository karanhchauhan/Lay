import type {StoryDashboardRow} from './storyDashboardModel';

export type GenreSignal={kind:'ANIME'|'MANGA';liked:number;partial:boolean;genres:{label:string;count:number}[]};
export type GenreOverlap={status:'ready'|'insufficient'|'partial';percent?:number;categories:{kind:'ANIME'|'MANGA';percent:number}[];sharedGenres:string[]};
const MIN_LIKED=5;
// A genre-pattern overlap, NOT a friendship score or shared-title percentage.
// Consume only bounded aggregate signals; no provider IDs, lists or raw progress.
export function genreOverlap(left:GenreSignal[],right:GenreSignal[]):GenreOverlap{
 const categories:GenreOverlap['categories']=[],shared=new Set<string>();let partial=false;
 for(const kind of ['ANIME','MANGA'] as const){
  const a=left.find(row=>row.kind===kind),b=right.find(row=>row.kind===kind);
  if(!a||!b||a.liked<MIN_LIKED||b.liked<MIN_LIKED)continue;
  if(a.partial||b.partial){partial=true;continue;}
  const valid=(row:GenreSignal)=>row.genres.length>0&&row.genres.length<=5&&row.genres.every(g=>typeof g.label==='string'&&g.label.length<=32&&Number.isSafeInteger(g.count)&&g.count>0&&g.count<=row.liked);
  if(!valid(a)||!valid(b))continue;
  const totalA=a.genres.reduce((n,g)=>n+g.count,0),totalB=b.genres.reduce((n,g)=>n+g.count,0);
  const bMap=new Map(b.genres.map(g=>[g.label,g.count]));
  let intersection=0;
  for(const g of a.genres){const other=bMap.get(g.label);if(other){intersection+=Math.min(g.count/totalA,other/totalB);shared.add(g.label);}}
  categories.push({kind,percent:Math.round(100*intersection)});
 }
 if(!categories.length)return {status:partial?'partial':'insufficient',categories:[],sharedGenres:[]};
 return {status:'ready',percent:Math.round(categories.reduce((n,c)=>n+c.percent,0)/categories.length),categories,sharedGenres:[...shared].sort()};
}
export function signalFromDashboard(rows:StoryDashboardRow[]):GenreSignal[]{
 return rows.map(row=>({kind:row.kind,liked:row.liked,partial:row.partial,genres:row.genres.map(g=>({label:g.label,count:g.count}))}));
}
