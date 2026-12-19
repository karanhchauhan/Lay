# Lay: taste, fandom and shared-match cards

13 October follow-up: the user approved future automatic comparison of **limited, non-identifying AniList aggregate interests after connection**, without a separate opt-in for each new connection. This supersedes the older dashboard-only product direction for *future* connections, not the disclosure made to existing connected owners. Existing connections require a fresh, explicit acknowledgment before any matching use. Neither path is active yet: there is no persisted match consent/version, peer signal store, pairing API, or real card export. The local `aggregateTasteMatch` helper measures bounded liked-genre overlap only and withholds percentages for small/partial samples; it does not read provider tokens or emit usernames, lists, titles, or account-to-Threads links. Before enabling it, implement versioned server-side acknowledgment, a revised new-connection explanation, revocation/disconnect handling, anti-enumeration/rate limits, and reviewed retention/provider terms. Do not silently reuse the existing dashboard cache.

Discussion and implementation record · 12 October 2026. Broader provider connections and the scoring model are not finalized. Implemented previews below do not imply completed OAuth or live social matching.

## Latest approved update

13 October export correction: the first Android share path requested card dimensions divided by display density, producing a small image (for example, 360 × 640 on a 3× story-size phone). Native capture now requests 1080 × 1920 story or 1080 × 1080 square output pixels in PNG. Because the preview is rasterized before output sizing, recipient apps may still compress it; verify the resulting file on a device. A future link on a real card remains a proposal only: it needs an opaque, revocable public card ID and app deep-link/fallback design, with both participants' consent, no raw location, provider identifiers, listening history, tokens or Threads/main identity crosswalk. Do not put a link on fictional sample cards.

Common Ground now offers **Orbit, Mixtape, Star chart, Ticket for two, Two worlds and Ripple**, in lilac/afterglow/paper and story/square sizes. Music is labelled a Spotify sharing concept; anime/manga an AniList concept. Every design keeps the fixed fictional pair, invented picks and nonremovable sample/not-connected labels. No live provider data, invitations or participant-approved sharing service is wired in.

AniList's approved server callback/private token storage is deployed, with connected-owner aggregate Story atlas and no username-search/comparison UI. Real authorization/Finish/dashboard verification remains user-assisted. Results never feed cards, public personas or automatic matching; obtaining OAuth is not approval for those extensions. See `ANILIST-OAUTH.md`. Spotify's Client ID/policy gate remains, Letterboxd/Strava are on hold.

## Earlier implemented previews (historical; provider status superseded above)

Story atlas refinement: a full-screen, original lilac graphical dashboard with Anime / Manga & more tabs, genre radar and status donut, format/comic-origin tiles, logged episodes/chapters/volumes and average personal rating (minimum five scored titles). Watch hours are a disclosed estimate from known runtime × logged progress, not a timer; actual reading hours and a distinct Webtoon count are unavailable. Public snapshots remain bounded and transient. A separate, visibly fictional fixture lets the user try the design without OAuth or fetching another person's list. Individual progress stays inside the adapter; neither aggregates nor provider results feed cards, personas or discovery. Client ID 00000 and the callback were supplied; secure OAuth is still pending approval/configuration. This supersedes the earlier credential-status note below.

Earlier extension (before Story atlas): Account's public AniList dashboard adds loaded/completed/in-progress/liked counts and top liked genres, with bounded-read—not lifetime-total—labels. The comparison shows shared genres without adding them into the work-overlap score. Connect AniList opens setup instructions; actual OAuth awaits secure server flow approval/configuration. Home can open the fixed fictional `blue.dawn × river.days` match breakdown and enter the same sample story-card studio; no sample profile is placed at a real location and no user-entered/provider identity is exported. The user now reports Spotify Premium; current policy restrictions still apply. See `PROVIDER-SETUP.md`.

- **Account → Common Ground card studio**: original lilac/afterglow/paper palettes; story 1080 × 1920 and square 1080 × 1080; two fictional personas/avatars, explainable score and three shared picks. Fixed fixtures only, with a nonremovable sample label and no arbitrary identity, location or provider-data inputs. Local PNG conversion/download code and native share-sheet code are implemented. Square rendering was checked at phone width; browser reported download start, but saved-file delivery could not be verified through automation. Native sharing awaits a device build. Nothing auto-posts.
- **Account → AniList overlap**: explicit public usernames, no tokens/API key/OAuth, no ownership verification. Reads up to 100 anime and 100 manga entries per person through the official GraphQL endpoint, only on request; excludes private/adult/unstarted/unrated entries and uses ratings 70/100+. Projected titles/IDs remain in memory for at most five minutes; close/background/hiding clears them. No import into Lay personas or database.
- Comparison v1 uses shared distinct work IDs divided by the union (Jaccard), requiring at least five qualifying picks per person/category. Missing categories are excluded, not zero. Composite averages qualifying categories equally. Partial/truncated or expired data withholds percentages; duplicates cannot inflate overlap. These are transparent beta hypotheses, not a friendship predictor or “good taste” ranking. Normalizing ratings, genre/franchise/popularity effects and dataset ordering remains future research.
- Requests are bounded, abortable and paced; 429 cooldown headers are respected without automatic replay. Live catalog/query-schema smoke tests passed after removing an unsupported `isPrivate` query argument; no real person's list was used in that check. A real consenting-pair comparison still needs QA. Public comparison results **do not feed exported cards**; actual shareable matches need participant choices and a separate data/consent contract.
- **Letterboxd and Strava are on hold**, per the user. Spotify remains policy/eligibility gated; MAL and film catalogs are future choices. No provider login, sports badge, persistent scoring service or nearby match layer was added.

## What the user wants

Lay helps people find shared interests and communities, not just the same song. Future interests include films, anime/manga, sports fandom and optionally activity. A shareable, distinctive card should celebrate **what two people have in common**, with a match percentage and shared favourites—not judge whose taste is better. No location or listening-history feed belongs on it.

## Provider feasibility

| Candidate | Useful role | Current boundary |
| --- | --- | --- |
| Spotify | Optional last-observed track/status; external Open in Spotify | Still deferred. Premium alone is not API eligibility or permission to infer taste. Revalidate OAuth, scopes, allowlists and policy against `M0-SPOTIFY-DECISION.md` before implementation. No manual link-paste onboarding. |
| TMDB | Searchable film/TV catalog for Lay-native favourites | Useful first movie slice; it does not connect a Letterboxd account. Free noncommercial use requires attribution; commercial use needs a licensing discussion. [Official FAQ](https://developer.themoviedb.org/docs/faq). |
| Letterboxd | Potential account/library connection | **On hold.** API access is request-only; its access page excludes several analysis/recommendation use cases. Do not promise automated match scoring or scrape around the restriction. A user-owned export is not a policy loophole. [Access terms](https://letterboxd.com/api-beta/access/). |
| AniList | Connected-owner anime/manga dashboard | Server OAuth deployed; final real authorization/owner-total QA pending. Username search removed; no pair sharing or public provider identities. Commercial use above $150/month revenue requires permission; competing list trackers/hoarding are prohibited. Community/social extensions require separate review, not assumed permission. [Official terms](https://github.com/AniList/docs/blob/master/docs/guide/terms-of-use.md), [authentication](https://github.com/AniList/docs/blob/master/docs/guide/auth/index.md), [rate limits](https://github.com/AniList/docs/blob/master/docs/guide/rate-limiting.md). |
| MyAnimeList | Alternative anime/manga account import | Investigate later. Current official authorization/reference pages could not be retrieved in this review; no access or policy assumptions are approved. [Official API reference](https://myanimelist.net/apiconfig/references/api/v2). |
| Strava | Optional personal activity or club context | **On hold.** OAuth exists, but display/redistribution restrictions make social match cards an uncertain fit. The agreement's user-only display rule and athlete-capacity provisions need written clarification for this use. Do not build cross-user activity scores on an assumption. Self-chosen “weekend runner” or “cycling” badges work without importing activity. [Auth](https://developers.strava.com/docs/authentication/), [API agreement](https://www.strava.com/legal/api_policy). |
| Hardcover | Niche book/library connection | Official GraphQL API exists; assess user authorization, commercial terms and permitted derived use before committing. [Official documentation repository](https://github.com/hardcoverapp/hardcover-docs/). |
| Last.fm | Optional music-library/top-artist source | API exists, but commercial use requires contacting Last.fm. It is not an automatic replacement for Spotify's policy gate. [Top artists](https://www.last.fm/api/show/user.getTopArtists), [terms](https://www.last.fm/api/tos). |

Recommendation: validate the mobile beta and bounded AniList comparison before expanding imports. Film favourites could use TMDB catalog data or a separately reviewed Trakt adapter; neither is implemented or chosen. Keep books as a later niche connection. Leave Strava out of the first matching system. These are recommended priorities, not finalized provider choices.

## An explainable score, not a personality verdict

Start with separate **music / films / anime-manga** scores and a shared-favourites count. Compute only from explicitly permitted data; explain which categories contributed. Missing accounts are missing evidence, not a zero score.

Proposed baseline for testing: weighted overlap of positively liked works, with rating agreement and broader tags considered only once their usefulness is validated. Normalize different rating habits; do not count mutual dislikes as shared favourites. Deduplicate the same anime imported from AniList and MAL. Cap franchise and popularity dominance.

For a composite, average only commonly enabled categories with enough evidence; equal category weights are the simplest initial hypothesis. Do not display a precise percentage for tiny samples—show “a few things in common” instead. Minimum sample sizes and weights require fixture studies and user testing before launch. A percentage describes observed overlap, not the probability of friendship.

Fitness and sports badges are conversation starters, separate from cultural overlap. Do not infer political beliefs from thread activity. No cross-persona or cross-provider public account linking is introduced by this plan.

## A recognizably Lay card

Proposed story format: 1080 × 1920; two chosen personas and avatars, one large overlap score, two or three shared favourites, category labels, and a small Lay mark/invite link. Possible copy: **Different people. Something in common.** A square variant can follow. Layout should use Lay's lilac/plum palette with an original ticket, woven-label or collectible-stamp treatment—not copy Spotify Blend.

Use the native share sheet or download; never auto-post to Instagram. A preview lets people select what appears. Until scoring is implemented, any design prototype must visibly say “sample,” not invent a real match. Sharing another person's chosen details requires their participation/permission.

Original sports fan badges can use text, colour and unique illustrated shapes. Do not copy team crests, player photographs or official marks without appropriate rights, or imply endorsement/verification.

## Small, testable future slices

1. Lay-native film favourites from a licensed catalog, with a skip path and delete controls; no mandatory preference onboarding.
2. One approved anime connection with minimum permissions, unlink/delete and failure states.
3. Explainable pairwise comparison with fixtures for missing data, small samples, duplicates and skewed ratings; no location dependency.
4. Sample card design review, then actual share/download using validated results and participant choices.
5. Additional fandom/books/activity adapters only after value and provider terms are demonstrated.

Replacement cost: a provider-independent work-ID and consent model makes another catalog/adapter a moderate change; changing an unversioned score later changes user-visible results, so scores need a version/evidence summary. Comparison helpers and sample renderer remain independently replaceable. The approved private AniList token/flow schema is now deployed, but no persistent library import or consented social-scoring service exists.
