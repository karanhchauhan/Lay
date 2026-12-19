# M0 — Spotify feasibility decision

Verified against official documentation on **9 October 2026 (Asia/Calcutta)**. Documentation review only: no developer dashboard, credentials, consented user, or live endpoint was available. Fixtures validate our handling, not Spotify access for this particular app.

## Decision

**Proceed with the independent M1 mock shell. Hold real Spotify linking, automatic taste inference, and Spotify-derived social clusters.**

Spotify Policy III.13 restricts analysis of Spotify content, including derived metrics and user profiling. III.14 restricts AI/ML ingestion. Our inference: automatic taste profiles and aggregate listening clusters require explicit clarification before implementation; user consent and an available endpoint do not establish permission. This is a release blocker, not a finding that the proposed feature is approved. Streaming, broadcasting, and synchronized audiovisual playback are excluded. [Developer Policy](https://developer.spotify.com/policy)

The M1 fallback needs no music account: browse fictional map groups and pseudonymous threads, inspect honest activity states, and change independent visibility controls. Manual genre/artist onboarding is removed. No substitute music provider is silently selected.

## Authentication and candidate scopes

For a future authorized integration, use Authorization Code with PKCE: a cryptographically random verifier, S256 challenge, one-time state bound to the session, exact redirect validation, and code exchange without a mobile client secret. Refresh tokens would be protected on the backend; never returned in public profile/presence payloads. Actual callback hosting and account-session architecture remain open. [Authorization](https://developer.spotify.com/documentation/web-api/concepts/authorization), [PKCE](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow)

Redirects require HTTPS except explicit loopback IP addresses for development; `localhost` is not an accepted OAuth redirect. The current localhost UI preview is not an OAuth callback. [Redirect rules](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)

| Candidate capability | Endpoint / scope | M0 disposition |
| --- | --- | --- |
| Display the user's top items | `GET /me/top/{type}` / `user-top-read` | Documented; inference/profile derivation is held for policy clarification. |
| Recent listening | `GET /me/player/recently-played` / `user-read-recently-played` | Optional later; not needed in minimum scope. No history collection now. |
| Optional observed track card | `GET /me/player/currently-playing` / `user-read-currently-playing` | Documented; no integration now. |
| Playback state, including private-session indicator | `GET /me/player` / `user-read-playback-state` | Documented; request only if required by an approved feature. |

Sources: [Scopes](https://developer.spotify.com/documentation/web-api/concepts/scopes), [Top items](https://developer.spotify.com/documentation/web-api/reference/get-users-top-artists-and-tracks), [Currently playing](https://developer.spotify.com/documentation/web-api/reference/get-the-users-currently-playing-track).

Top items are Spotify-calculated affinities, not proof of current playback. Artist genres are marked deprecated and can be empty, so genre vectors cannot be assumed. Do not depend on recommendations, audio analysis, or deprecated fields. No email, private playlists, playback-write, or streaming scopes are requested in M1. Any later consent text must explain the approved purpose of each scope; the app must not promise automatic profiling before the gate is resolved.

## Beta eligibility and quotas

New development apps require a Premium **app owner** and allow at most five authenticated, allowlisted users. Non-allowlisted users may authenticate but encounter API 403 responses. Extended access is not automatic: the documented partner criteria include an organization, a launched service, at least 250k monthly active users, and review. This is suitable only for a tiny eligible development trial, not an assumed public beta. The owner's subscription, allowlist, app mode, and eligibility are unverified. [Quota modes](https://developer.spotify.com/documentation/web-api/concepts/quota-modes)

The February guide lists one Client ID for new developers, but the **July 2026 changelog supersedes that with 25 apps per account** and shared per-developer quota buckets. Additional Client IDs must not be used to evade limits. [February changes](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide), [July changes](https://developer.spotify.com/documentation/web-api/references/changes/july-2026)

Rate limits measure requests in a rolling 30-second window; numerical limits vary and are not guaranteed publicly. Some endpoints have separate limits. An ordinary 429 normally supplies `Retry-After` seconds. Quota exhaustion is also 429 but includes `error.reason: "QUOTA_EXCEEDED"`; do not treat it as an ordinary short retry. [Rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits), [Quota modes](https://developer.spotify.com/documentation/web-api/concepts/quota-modes)

Proposed implementation, not Spotify's guaranteed allowance: foreground-only reads, one in-flight request per user, coalesced backend cache, minimum 60-second refresh interval, exponential backoff with jitter, and a shared circuit breaker. Honor the full Retry-After; if missing, start at 60 seconds and grow. On QUOTA_EXCEEDED stop scheduled retries until operator-approved recovery. Do not continuously poll all users. No live polling or provider cache is implemented in M1.

## Presence response contract

`GET /me/player` explicitly lists 200, 204, 401, 403, and 429. It can identify private sessions, absent items, and paused playback. Its `timestamp` is the last playback-state change, **not** the time our service observed it. The documented interface is request/response; no push-stream or uninterrupted freshness guarantee was verified. [Playback state](https://developer.spotify.com/documentation/web-api/reference/get-information-about-the-users-current-playback)

| Fixture | Safe application outcome |
| --- | --- |
| 200, supported track, playing, fresh | “Last observed” with observedAt/expiresAt; never guaranteed “listening now.” |
| 204, null item, private session, unsupported item | Not currently available; clear track details. Never conclude “not listening.” |
| 200 paused | Paused/unavailable status, no active listening claim. |
| 401 | Authorization expired; reconnect state. A future backend may attempt a single refresh. |
| 403 | Access unavailable; no repeated automatic retry or false identity assumption. |
| 429 ordinary | Rate-limited state; parse Retry-After and suppress track details. |
| 429 QUOTA_EXCEEDED | Quota unavailable; stop automated retry. |
| Network error / loading / empty | Explicit independent UI state; fallback navigation remains usable. |
| Stale or future-dated observation | Hide track details; mark stale/unavailable. |

The mock contract uses an injected clock, 120-second maximum observation lifetime, source, limited confidence, and hidden/aggregate-only privacy class. This TTL is a replaceable demo setting, not an approved production retention decision. Visibility withdrawal hides the public snapshot immediately; frontend timers expire displayed observations without requiring navigation.

## Artwork, storage, and deletion

Spotify-supplied metadata needs Spotify attribution and a link to the relevant Spotify item. Album artwork must remain intact: no cropping, distortion, overlays, or animation. Thus future “album bubbles” must contain intact square artwork; only surrounding decorations may move. M1 art and titles are original fictional fixtures, not fetched Spotify content. [Design and branding](https://developer.spotify.com/documentation/design)

Storage must be necessary and temporary; no indefinite Spotify-content database. On disconnect, stop access/processing and delete Spotify personal data, including derived data; the Data Protection Appendix specifies deletion within five days. Proposed engineering target: immediate active-store purge and a documented backup deletion process before launch. No tokens or provider data are stored now. [Terms IV.3, V.9, Appendix A.5](https://developer.spotify.com/terms)

## Product-owner decisions still open

1. Obtain Spotify clarification for inference/social aggregation, or redesign the live-data portion around independently authorized sources. No provider has been substituted.
2. Confirm whether a five-user development trial is useful and whether the app owner is eligible.
3. Choose launch geography and a licensed map provider before M2 real geography; the M1 canvas is explicitly an illustrative sample, not a real-city map.
4. Choose alias scope, messaging timing, backend/auth provider, data retention, age rules, and moderation operations before real accounts or posts.

## Exit status

The documentation spike is recorded and the requested failure fixtures can be tested offline. M1 is permitted as an independent mock prototype. **M0 has not cleared the gate for real Spotify automatic taste inference or social presence.** No live OAuth or API success is claimed. M2 geography and M3 integration remain separate milestones with the decisions above outstanding.
