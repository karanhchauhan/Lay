// Read-only schema/catalog smoke check. Never retrieves a real person's list.
import { ANILIST_QUERY, ANILIST_DASHBOARD_QUERY, ANILIST_ENDPOINT } from '../src/anilist.ts';
const requests = [
  { query: '{ Media(id:1){id type title{userPreferred}} }', variables: {} },
  { query: ANILIST_QUERY, variables: { name: 'LaySchemaCheck_000000', type: 'ANIME', page: 1 } },
  { query: ANILIST_DASHBOARD_QUERY, variables: { name: 'LaySchemaCheck_000000', type: 'MANGA', page: 1 } },
];
for (const [index, body] of requests.entries()) {
  const response = await fetch(ANILIST_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const json = await response.json();
  if (index === 0) {
    if (!response.ok || !json.data?.Media?.id) throw new Error('AniList catalog smoke check failed.');
    console.log('AniList catalog: HTTP ' + response.status + ', media lookup passed.');
  } else {
    const invalid = json.errors?.some(error => /Unknown argument|Cannot query field|Unknown type|does not exist in|invalid value/i.test(error.message));
    if (invalid) throw new Error('AniList query schema failed: ' + json.errors.map(error => error.message).join(' / '));
    if (response.status >= 500 || response.status === 429) throw new Error('AniList schema check unavailable.');
    console.log('AniList '+(index===1?'comparison':'dashboard')+' query: schema accepted; fictional username returned no real account data.');
  }
}
