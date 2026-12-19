import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CHAT_EMOJIS, shouldSendChatKey } from '../src/chatComposer.ts';
import { MAP_MAX_ZOOM } from '../src/runtimeConfig.ts';
import { TOPICS, COMMUNITIES } from '../src/catalog.ts';
import { threadsCloudMotion, THREADS_TRANSITION_MS } from '../src/threadsMotion.ts';
test('chat keyboard: Enter sends, Shift+Enter and IME composition do not; emoji tray contains emojis, not starter text',()=>{
 assert.equal(shouldSendChatKey('Enter'),true);
 assert.equal(shouldSendChatKey('Enter',true),false);
 assert.equal(shouldSendChatKey('Enter',false,true),false);
 assert.equal(shouldSendChatKey('a'),false);
 assert.ok(CHAT_EMOJIS.length>=40);for(const value of CHAT_EMOJIS)assert.ok(value.length<=4);
});
test('interaction boundaries: closer geography does not refine location, retired posts stay valid, and GPS still requires a tap',async()=>{
 assert.equal(MAP_MAX_ZOOM,15);assert.equal(TOPICS.length,9);
 assert.ok(TOPICS.some(t=>t.id==='anime & manga'));assert.ok(!TOPICS.some(t=>t.id==='small discoveries'));assert.ok(COMMUNITIES.includes('small discoveries'));
 const nearby=await readFile(new URL('../src/NearbyMap.tsx',import.meta.url),'utf8');
 assert.match(nearby,/offerOnOpen/);assert.match(nearby,/label="Continue to location permission" onPress=/);
 assert.equal(nearby.match(/session\.current\?\.start\(/g)?.length,1);
 const transition=await readFile(new URL('../src/ThreadsEntrance.tsx',import.meta.url),'utf8');
 assert.equal(THREADS_TRANSITION_MS,950);
 assert.deepEqual(threadsCloudMotion(true,false),{enabled:true,duration:950});
 for(const [active,reduced] of [[false,false],[true,true],[false,true]])assert.deepEqual(threadsCloudMotion(active,reduced),{enabled:false,duration:0});
 assert.match(transition,/if\(!plan.enabled\).*progress\.setValue\(1\)/);
 assert.match(transition,/threads-cloud-back/);assert.match(transition,/threads-cloud-front/);assert.match(transition,/translateY/);
 assert.match(transition,/pointerEvents="none"/);assert.match(transition,/animation\.stop\(\)/);
 for(const file of ['App.tsx','src/LiveShell.tsx'])assert.match(await readFile(new URL('../'+file,import.meta.url),'utf8'),/ThreadsCloudTransition active=\{route==='threads'/);
});
