import type { richAnimeDashboard } from './anilist';
export type StoryDashboardRow = ReturnType<typeof richAnimeDashboard>[number] & { topTitles?: { title: string; coverUrl: string | null }[] };
// Independent, clearly labelled design fixture; never passed into provider comparison or stored as an account.
export function storyDashboardPreview(): StoryDashboardRow[] {
  return [
    {kind:'ANIME',loaded:38,completed:25,inProgress:6,liked:27,partial:false,
      genres:[{label:'Drama',count:19},{label:'Fantasy',count:14},{label:'Action',count:12},{label:'Slice of Life',count:11},{label:'Romance',count:7}],
      metrics:{episodes:498,watchMinutes:11952,episodesWithoutDuration:0,chapters:0,volumes:0,averageRating:85.6,ratedTitles:29,paused:2,planned:4,dropped:1,unknownProgressTitles:0,unknownVolumeTitles:0,
        formats:[{label:'TV series',count:31},{label:'Films',count:4},{label:'OVA',count:2},{label:'Music',count:1}],origins:[]}},
    {kind:'MANGA',loaded:26,completed:13,inProgress:7,liked:18,partial:false,
      genres:[{label:'Fantasy',count:13},{label:'Adventure',count:10},{label:'Drama',count:7},{label:'Romance',count:6},{label:'Comedy',count:4}],
      metrics:{episodes:0,watchMinutes:0,episodesWithoutDuration:0,chapters:1253,volumes:82,averageRating:89.2,ratedTitles:19,paused:1,planned:4,dropped:1,unknownProgressTitles:0,unknownVolumeTitles:0,
        formats:[{label:'Comics',count:23},{label:'Novels',count:2},{label:'One-shots',count:1}],origins:[{label:'Manga · Japan',count:14},{label:'Manhwa · Korea',count:6},{label:'Manhua · China',count:3},{label:'Comics · Taiwan',count:1}]}},
  ];
}
