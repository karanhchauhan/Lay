import test from 'node:test';
import assert from 'node:assert/strict';
import { createSocialState, transition, visiblePosts, visibleChats, publicProfile, exportSpace } from '../src/social.ts';
import { assertPublicPayload } from '../src/domain.ts';
const now = 1791590000000;
const url = 'https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6';
const apply = (state, action, time = now) => { const result = transition(state, action, time); assert.equal(result.error, undefined); return result.state; };
const postAction = { type: 'post', title: 'A small thought', body: 'A local-only test.', community: 'everyday life' };

test('four-tab mobile session starts anonymous, separate and hidden', () => {
  const state = createSocialState(now);
  assert.equal(state.active, 'anonymous');
  assert.notEqual(state.spaces.anonymous.profile.alias, state.spaces.public.profile.alias);
  for (const space of Object.values(state.spaces)) assert.deepEqual(space.visibility, { area: false, listening: false });
  assert.notEqual(state.spaces.anonymous.posts, state.spaces.public.posts);
  assert.doesNotThrow(() => assertPublicPayload(publicProfile(state)));
});
test('post/reply/save/vote actions are immutable and scoped to one persona', () => {
  const before = createSocialState(now); const frozen = JSON.stringify(before);
  let state = apply(before, postAction);
  const post = state.spaces.anonymous.posts[0];
  state = apply(state, { type: 'reply', postId: post.id, body: 'My response', parentId: null });
  state = apply(state, { type: 'save', postId: post.id }); state = apply(state, { type: 'vote', postId: post.id });
  assert.equal(JSON.stringify(before), frozen);
  assert.equal(state.spaces.anonymous.posts[0].replies.length, 1);
  state = apply(state, { type: 'switch', persona: 'public' });
  assert.equal(visiblePosts(state).some(item => item.id === post.id), false);
  assert.deepEqual(state.spaces.public.saved, []); assert.deepEqual(state.spaces.public.votes, []);
  assert.ok(transition(state, { type: 'reply', postId: post.id, body: 'Cross-persona attempt', parentId: null }, now).error);
});
test('persona switching withdraws every song/area share without removing blocks', () => {
  let state = createSocialState(now);
  state = apply(state, { type: 'visibility', key: 'listening', value: true });
  state = apply(state, { type: 'visibility', key: 'area', value: true });
  state = apply(state, { type: 'share-song', url, label: 'Test' });
  state = apply(state, { type: 'block', alias: 'moss.radio' });
  state = apply(state, { type: 'switch', persona: 'public' });
  state = apply(state, { type: 'switch', persona: 'anonymous' });
  for (const space of Object.values(state.spaces)) { assert.deepEqual(space.visibility, { area: false, listening: false }); assert.equal(space.sharedSong, null); }
  assert.deepEqual(state.blocked, ['moss.radio']);
});
test('listening consent is required and withdrawal discards the song', () => {
  let state = createSocialState(now);
  assert.ok(transition(state, { type: 'share-song', url, label: 'Test' }, now).error);
  state = apply(state, { type: 'visibility', key: 'listening', value: true });
  assert.equal(state.spaces.anonymous.visibility.area, false);
  state = apply(state, { type: 'share-song', url, label: 'Test' });
  state = apply(state, { type: 'visibility', key: 'listening', value: false });
  assert.equal(state.spaces.anonymous.sharedSong, null);
});
test('block applies to posts and chats across persona switches', () => {
  let state = apply(createSocialState(now), { type: 'block', alias: 'moss.radio' });
  assert.equal(visiblePosts(state).some(post => post.alias === 'moss.radio'), false);
  assert.equal(visibleChats(state).some(chat => chat.alias === 'moss.radio'), false);
  const hidden = state.spaces.anonymous.chats.find(chat => chat.alias === 'moss.radio');
  assert.ok(transition(state, { type: 'message', chatId: hidden.id, body: 'Hello', offline: false }, now).error);
  state = apply(state, { type: 'switch', persona: 'public' });
  assert.equal(visiblePosts(state).some(post => post.alias === 'moss.radio'), false);
  state = apply(state, { type: 'unblock', alias: 'moss.radio' });
  assert.equal(visiblePosts(state).some(post => post.alias === 'moss.radio'), true);
});
test('mute is persona-scoped and reversible', () => {
  let state = apply(createSocialState(now), { type: 'mute', alias: 'little.comet' });
  assert.equal(visiblePosts(state).some(post => post.alias === 'little.comet'), false);
  state = apply(state, { type: 'switch', persona: 'public' });
  assert.equal(visiblePosts(state).some(post => post.alias === 'little.comet'), true);
  state = apply(state, { type: 'switch', persona: 'anonymous' });
  state = apply(state, { type: 'unmute', alias: 'little.comet' });
  assert.equal(visiblePosts(state).some(post => post.alias === 'little.comet'), true);
});
test('reports require valid reasons, block targets, and do not include private message bodies', () => {
  let state = createSocialState(now);
  assert.ok(transition(state, { type: 'report', alias: 'moss.radio', reason: 'Invalid' }, now).error);
  state = apply(state, { type: 'report', alias: 'moss.radio', reason: 'Privacy concern' });
  assert.deepEqual(state.reports, [{ alias: 'moss.radio', reason: 'Privacy concern', createdAt: now }]);
  assert.ok(state.blocked.includes('moss.radio'));
});
test('requests prohibit replies until accepted, then messages remain local', () => {
  let state = createSocialState(now); const request = visibleChats(state).find(chat => chat.status === 'request');
  const action = { type: 'message', chatId: request.id, body: 'Hello there', offline: false };
  assert.ok(transition(state, action, now).error);
  state = apply(state, { type: 'accept', chatId: request.id }); state = apply(state, action);
  assert.equal(visibleChats(state).find(chat => chat.id === request.id).messages.at(-1).status, 'local');
  state = apply(state, { type: 'switch', persona: 'public' });
  assert.ok(transition(state, action, now).error);
});
test('decline and delete remove the selected local conversation only', () => {
  let state = createSocialState(now); const initial = visibleChats(state);
  state = apply(state, { type: 'decline', chatId: initial[1].id });
  assert.equal(visibleChats(state).length, 1);
  state = apply(state, { type: 'delete-chat', chatId: initial[0].id });
  assert.equal(visibleChats(state).length, 0);
  assert.equal(state.spaces.public.chats.length, 2);
});
test('offline messages fail explicitly; retry never duplicates the message', () => {
  let state = createSocialState(now); const chatId = visibleChats(state).find(chat => chat.status === 'accepted').id;
  state = apply(state, { type: 'message', chatId, body: 'Retry me', offline: true });
  const message = visibleChats(state).find(chat => chat.id === chatId).messages.at(-1);
  assert.equal(message.status, 'failed');
  assert.ok(transition(state, { type: 'retry', chatId, messageId: message.id, offline: true }, now).error);
  state = apply(state, { type: 'retry', chatId, messageId: message.id, offline: false });
  state = apply(state, { type: 'retry', chatId, messageId: message.id, offline: false });
  const result = visibleChats(state).find(chat => chat.id === chatId).messages;
  assert.equal(result.length, 2); assert.equal(result.at(-1).status, 'local');
});
test('input limits, whitespace, unknown communities and foreign reply parents fail safely', () => {
  const state = createSocialState(now);
  for (const change of [{ title: '  ' }, { title: 'a'.repeat(141) }, { body: '' }, { body: 'a'.repeat(2001) }, { community: 'invalid' }]) assert.ok(transition(state, { ...postAction, ...change }, now).error);
  for (const body of ['  ', 'x'.repeat(1001)]) assert.ok(transition(state, { type: 'reply', postId: 'sample-0', body, parentId: null }, now).error);
  assert.ok(transition(state, { type: 'reply', postId: 'sample-0', body: 'A reply', parentId: 'sample-reply-1' }, now).error);
});
test('nested replies allow one child level; blocked parents cannot be replied to', () => {
  let state = createSocialState(now);
  state = apply(state, { type: 'reply', postId: 'sample-0', body: 'Nested reply', parentId: 'sample-reply-0' });
  const child = state.spaces.anonymous.posts[0].replies.at(-1);
  assert.ok(transition(state, { type: 'reply', postId: 'sample-0', body: 'Too deep', parentId: child.id }, now).error);
  state = apply(state, { type: 'block', alias: 'cloud.lines' });
  assert.ok(transition(state, { type: 'reply', postId: 'sample-0', body: 'Blocked parent', parentId: 'sample-reply-0' }, now).error);
});
test('search, community, saved, joined and top sorting compose correctly', () => {
  let state = createSocialState(now);
  assert.equal(visiblePosts(state, { query: '  fictional world  ' }).length, 1);
  assert.equal(visiblePosts(state, { query: 'no-such-word' }).length, 0);
  assert.equal(visiblePosts(state, { sort: 'top' })[0].id, 'sample-2');
  assert.equal(visiblePosts(state, { savedOnly: true }).length, 0);
  state = apply(state, { type: 'save', postId: 'sample-2' });
  assert.equal(visiblePosts(state, { savedOnly: true, community: 'on repeat' }).length, 1);
  assert.equal(visiblePosts(state, { joinedOnly: true, community: 'on repeat' }).length, 0);
  state = apply(state, { type: 'join', community: 'on repeat' });
  assert.equal(visiblePosts(state, { joinedOnly: true, community: 'on repeat' }).length, 1);
});
test('votes and saves toggle; only owned posts can be deleted', () => {
  let state = createSocialState(now);
  assert.ok(transition(state, { type: 'delete-post', postId: 'sample-0' }, now).error);
  for (const type of ['vote', 'save']) { state = apply(state, { type, postId: 'sample-0' }); state = apply(state, { type, postId: 'sample-0' }); }
  assert.deepEqual(state.spaces.anonymous.saved, []); assert.deepEqual(state.spaces.anonymous.votes, []);
  state = apply(state, postAction); const id = state.spaces.anonymous.posts[0].id;
  state = apply(state, { type: 'save', postId: id }); state = apply(state, { type: 'delete-post', postId: id });
  assert.equal(visiblePosts(state).some(post => post.id === id), false); assert.deepEqual(state.spaces.anonymous.saved, []);
});
test('rate cap is shared across personas and expires without storing message bodies', () => {
  let state = createSocialState(now);
  for (let i = 0; i < 8; i++) state = apply(state, postAction, now + i);
  assert.ok(transition(state, postAction, now + 9).error);
  state = apply(state, { type: 'switch', persona: 'public' });
  assert.ok(transition(state, postAction, now + 9).error);
  state = apply(state, postAction, now + 60_010);
  assert.deepEqual(state.recentActions, [now + 60_010]);
});
test('editing one persona cannot reuse the other alias or impersonate a sample peer', () => {
  let state = apply(createSocialState(now), postAction);
  for (const alias of ['x', 'bad space', 'sunny.days', 'moss.radio']) assert.ok(transition(state, { type: 'profile', alias, bio: '', avatar: 'star' }, now).error);
  state = apply(state, { type: 'profile', alias: 'NEW.ORBIT', bio: 'My own words', avatar: 'star' });
  assert.equal(state.spaces.anonymous.profile.alias, 'new.orbit'); assert.equal(state.spaces.anonymous.posts[0].alias, 'new.orbit');
  assert.equal(state.spaces.public.profile.alias, 'sunny.days');
});
test('owner export omits the other persona and private message content', () => {
  let state = createSocialState(now); const chatId = visibleChats(state)[0].id;
  state = apply(state, { type: 'message', chatId, body: 'private-body-canary', offline: false });
  const payload = exportSpace(state); const text = JSON.stringify(payload);
  assert.equal(text.includes('sunny.days'), false); assert.equal(text.includes('private-body-canary'), false);
  assert.equal(payload.localMessageCount, 1); assert.doesNotThrow(() => assertPublicPayload(payload));
});
test('reset creates fresh isolated samples with all user-entered state removed', () => {
  let state = apply(createSocialState(now), postAction);
  state = apply(state, { type: 'block', alias: 'moss.radio' });
  state = createSocialState(now + 1000);
  assert.equal(state.active, 'anonymous'); assert.deepEqual(state.blocked, []); assert.equal(state.spaces.anonymous.posts.some(post => post.mine), false);
});
