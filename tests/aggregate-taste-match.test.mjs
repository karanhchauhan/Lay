import {test} from 'node:test';
import assert from 'node:assert/strict';
import {genreOverlap,signalFromDashboard} from '../src/aggregateTasteMatch.ts';
import {storyDashboardPreview} from '../src/storyDashboardModel.ts';
const anime=(genres,liked=10,partial=false)=>({kind:'ANIME',liked,partial,genres});
test('aggregate matching measures genre pattern only and exposes no provider identity or titles',()=>{
 const a=anime([{label:'Drama',count:6},{label:'Fantasy',count:4}]);
 const b=anime([{label:'Drama',count:5},{label:'Comedy',count:5}]);
 const result=genreOverlap([a],[b]);
 assert.deepEqual(result,{status:'ready',percent:50,categories:[{kind:'ANIME',percent:50}],sharedGenres:['Drama']});
 assert.equal(JSON.stringify(result).includes('accountId'),false);
});
test('partial or weak signals withhold a percentage; missing manga is not treated as zero',()=>{
 const row=anime([{label:'Drama',count:5}],5);
 assert.equal(genreOverlap([row],[{...row,partial:true}]).status,'partial');
 assert.equal(genreOverlap([row],[{...row,liked:4}]).status,'insufficient');
 assert.equal(genreOverlap([row],[row]).percent,100);
 assert.deepEqual(genreOverlap([],[]),{status:'insufficient',categories:[],sharedGenres:[]});
});
test('real dashboard projection supplies only bounded aggregate genre fields to the scorer',()=>{
 const rows=storyDashboardPreview(),signals=signalFromDashboard(rows);
 assert.deepEqual(Object.keys(signals[0]).sort(),['genres','kind','liked','partial']);
 assert.equal(genreOverlap(signals,signals).percent,100);
});
