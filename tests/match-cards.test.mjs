import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { comparePicks, sampleComparison, renderSampleCard, cardSize, CARD_KINDS, CARD_THEMES, CARD_FORMATS, CARD_DESIGNS } from '../src/matchCards.ts';
const picks = ids => ids.map(id=>({id:String(id),title:'Pick '+id}));
test('comparison: missing and tiny categories withhold percentages; duplicate IDs do not inflate scores',()=>{
 assert.equal(comparePicks([],picks([1,2,3,4,5])).score,null);
 assert.equal(comparePicks(picks([1,2]),picks([1,2])).score,null);
 const a=picks([1,2,3,4,5,5]),b=picks([1,2,3,6,7]);
 assert.equal(comparePicks(a,b).score,43);assert.equal(comparePicks(a,b).union,7);
 assert.equal(comparePicks(a,b).score,comparePicks(b,a).score);
 assert.equal(comparePicks(picks([1,2,3,4,5]),picks([1,2,3,4,5])).score,100);
});
test('new card layouts separate score captions, names, shared picks and footer in both sizes',()=>{
 for(const design of CARD_DESIGNS.filter(value=>value!=='orbit'))for(const format of CARD_FORMATS){
  const svg=renderSampleCard({kind:'music',theme:'lilac',format,design});
  const baseline=label=>Number(svg.match(new RegExp('<text x="540" y="(\\d+)"[^>]*>'+label+'</text>'))?.[1]);
  const caption=baseline('SAMPLE SHARED-PICKS OVERLAP'),names=baseline('blue.dawn × river.days');
  assert.ok(names-caption>=39,'caption and names need separate lines');
  const panel=svg.match(/<rect x="85" y="(\d+)" width="910" height="(\d+)"/);
  assert.ok(Number(panel[1])-names>=25);
  assert.ok(Number(panel[1])+Number(panel[2])<(format==='story'?1735:945));
 }
});
test('sample export: every format/theme retains a visible sample label and excludes arbitrary private inputs',()=>{
 for(const kind of CARD_KINDS)for(const theme of CARD_THEMES)for(const format of CARD_FORMATS)for(const design of CARD_DESIGNS){
  const svg=renderSampleCard({kind,theme,format,design,alias:'private.person',token:'secret-token',coordinates:{latitude:1,longitude:2}});
  assert.match(svg,/DESIGN SAMPLE/);assert.match(svg,/FICTIONAL/);assert.match(svg,/NOT CONNECTED/);
  assert.doesNotMatch(svg,/private\.person|secret-token|latitude|longitude|<script|href=/);
  assert.match(svg,new RegExp('height="'+(format==='story'?1920:1080)+'"'));
 }
 assert.throws(()=>renderSampleCard({kind:'music',theme:'<script>',format:'story'}));
 assert.throws(()=>renderSampleCard({kind:'music',theme:'lilac',format:'story',design:'<script>'}));
 assert.equal(new Set(CARD_DESIGNS.map(design=>renderSampleCard({kind:'music',theme:'lilac',format:'story',design}))).size,6);
 assert.equal(sampleComparison('together').score,64);
});
test('native shares use full-size PNG output pixels, not density-divided thumbnails',async()=>{
 assert.deepEqual(cardSize('story'),{width:1080,height:1920});
 assert.deepEqual(cardSize('square'),{width:1080,height:1080});
 const source=await readFile(new URL('../src/cardExport.ts',import.meta.url),'utf8');
 assert.match(source,/captureRef\(view, \{ format: 'png', result: 'tmpfile', width: size\.width, height: size\.height \}\)/);
 assert.doesNotMatch(source,/PixelRatio|\/ scale|quality:/);
});
