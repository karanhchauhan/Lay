# Lay privacy boundaries

## Current beta — 12 October 2026

The historical prototype below is not the current connected app. The beta uses Supabase authentication and private social storage, and MapTiler receives map tile requests and the client's network address. See [integration status](INTEGRATION-STATUS.md) for deployed controls and known limitations.

Location is optional and foreground-only in the signed-in map. The driver immediately reduces each usable fix to an approximately **1.1 km owner-local neighbourhood cell** (`area2`); state holds only that cell and timestamps. This replaces the old 5 km default at the user's request for closer private orientation; legacy area1 cells retain their old meaning until transient expiry. No raw fixes are logged, persisted, serialized or sent to Lay. MapTiler receives tiles for the approximate area/network address, never account/avatar information. The main avatar is rendered locally at the cell centroid, with an approximate label, not a building/OS-location pin. No other people's locations, public discovery or location history are implemented.

Zoom never refines marker precision. A 64 px vector avatar/soft circular halo replaces the rejected square highlight. Bad device accuracy (over 1 km), stale/future/invalid fixes fail closed rather than inventing precision. Native uses Balanced foreground acquisition; browser asks for better accuracy after explicit consent only. Actual accuracy depends on device/provider and is not guaranteed. The centre is within about 0.8 km of the accepted fix at this grid size, **not** a bound on error from the real person. Never reuse this private display centre as a public/social payload. Public nearby discovery needs a separate aggregation/consent/threat model.

The development-only self-map fixture requests no GPS/account. Its illustrative Anand Nagar neighbourhood is based on a rounded public landmark, not a lookup or marker of the user's supplied apartment/building. Sample avatar and region are clearly labelled; they cannot verify residence or current position.

Home now offers the explanation on its first open per authenticated account session. The OS permission API remains behind the Continue tap; dismissal never starts collection. Returning to Home or foreground does not auto-restart GPS. Zoom cap 15 affects public geography only, not the coarse-cell projection or people precision. The profile-peek/story-card sample is outside the real map layer and explicitly fictional; there is no inferred geographic membership.

A fix must be recent and sufficiently accurate; invalid, stale or polar fixes fail closed. Initial acquisition times out, and an area expires after two minutes without a new accepted fix. Leaving the map, changing persona, hiding/backgrounding Lay or opting out stops the watcher and clears the area. Late permission/subscription callbacks cannot reactivate a cancelled session. Background and motion permissions are disabled. OS permission dialogs and suspension behaviour still need Android/iPhone device QA.

Location consent does not enable listening visibility. Neither persona's location is published. Before implementing nearby people, validate population aggregation, sparse-area suppression, repeated-query inference, independent opt-in, expiry and account-wide block enforcement on the server. A coarse cell alone is not proof of safe people discovery.

One account owns two identities: Home/Chats/Account use the main profile, while Threads automatically uses a stable assigned pseudonym/avatar and its embedded inbox. New assignments use random material, not email, Spotify, AniList or other provider attributes. Main profiles cannot publish thread content; both chat participants must use the same identity context. Server guards reject cross-context writes and hide legacy cross-context conversations without deleting them. Own content from either identity can be exported privately in Account; nothing publishes their relationship to other people. Existing aliases are retained, not silently rerolled.

Public and anonymous personas remain distinct in other users' projections; internal account relationships exist only for authorization and abuse enforcement. This does not prevent correlation from voluntarily reused names, self-disclosure, message content or block side effects. Exact main-username lookup exposes only the requested alias/avatar, not a directory or private account/provider data; enumeration/flood hardening remains a release requirement.

AniList login now uses the approved server code exchange/private encrypted token storage. The provider grants broad unscoped access, but Lay issues read queries only. A one-use callback state and original-client verifier bind the handoff to the verified Lay account; the provider token/ID stays encrypted server-side and never appears in callback/client payloads. Clients cannot access the token tables/helper. Username-search/comparison UI was removed. Disconnect deletes Lay's stored connection; revoke Lay in AniList settings to invalidate provider authorization. Account deletion cascades through the stored connection. See `ANILIST-OAUTH.md` for expiry, request metadata, secret-rotation and physical-cleanup limitations.

Owner dashboard requests discard private/adult entries and return only safe aggregate counters, genres, formats and origin breakdowns. Results clear on close/background/browser hiding and expire after five minutes. Bounded paging, pacing, cancellation and cooldown apply. Data does not feed personas, cards or nearby discovery. Common Ground exports use fixed fictional fixtures only; no usernames, location, account links, tokens or histories are accepted by the renderer. Nothing auto-posts.

Story atlas requests progress/progressVolumes, typical episode duration, format and country of origin only after an explicit connected-owner dashboard read. Its server adapter discards private/adult entries, notes, dates, repeats and account identity; per-title progress never reaches React state. Safe aggregate episodes/chapters/volumes, statuses and metadata counts reach short-lived dashboard memory. No reading hours, rewatch assumptions or Webtoon classifiers are fabricated. Watch time estimates use known duration × logged episode progress; incomplete coverage is disclosed and wholly unknown values stay blank. Average personal rating requires five scored titles, is not a taste/compatibility score and excludes unscored/planned entries. Loaded counts include safe unrated/planned titles; liked genres use started works rated 70/100+. Counts cover at most 100 entries/category, not lifetime totals. Genres are allowlisted and works deduplicated internally. The fictional design preview stays separate from connected results/cards/personas. Real provider authorization and dashboard still need user-assisted QA.

Password inputs are hidden by default; revealing is explicit and resets when changing credential mode or backgrounding/hiding Lay. Logging out clears the in-memory AniList handoff and this device's Lay session, not the account or provider connection. Never include a revealed real password or callback URL in screenshots/logs.

Messages are access-controlled, not end-to-end encrypted. Reports reach a private queue, not a staffed response service. Browser tokens are memory-only; native session storage is encrypted and device-only. No analytics, Spotify account connection or playback-history collection is implemented. Device permission dialogs, app-switcher privacy and native sharing still need actual device verification.

## Historical first prototype (superseded)

## Data flow

Bundled fictional fixtures → pure matching/display rules → React Native UI. Preferences, bookmarks, blocks, and demo reports exist only in React memory. No app analytics, persistent storage, location API, music API, or server is connected. The Expo development server supplies code and local development tooling; it is not a production backend.

## Controls already implemented

- New sessions start pseudonymous, with matching and area discovery disabled.
- Match scores and shared-genre labels disappear when matching is disabled.
- Display objects use an explicit allowlist, including nested song fields, so arbitrary source metadata is not forwarded.
- The two persona pools have no crosswalk. Switching clears preferences and all session artifacts before selecting the other pool.
- Blocked profiles disappear from discovery and bookmarks. Reports also hide the target, but are not delivered anywhere.
- The area illustration uses fixed synthetic regions, no coordinates, no individual pins, no distances, and no search-based drilldowns. Groups below 10 fictional members are suppressed; larger counts are rounded down to tens. Ten is a demonstration parameter, not an approved production privacy threshold.

## Before real users or real locations

The next design must cover authentication and authorization, persistent anti-abuse controls, protected account-to-persona relationships, metadata separation, consent changes, retention, deletion, moderator privileges, and notifications. Client-side filtering alone is not a security boundary.

Threats include stalking through repeated observations, public/anonymous correlation, scraping, account enumeration, ban evasion, and malicious reporting. A production map would need a separate threat model covering repeated queries and changing populations; these synthetic examples do not validate it.

Never send raw account identifiers or exact location to other users. Avoid exact coordinates at collection time where possible. Production blocks must not be bypassed by switching persona, and any internal enforcement association must never be exposed publicly. Major backend and data-model decisions require the user's approval under AGENTS.md.
