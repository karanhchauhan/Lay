# Lay — Social Music Discovery

A mobile-first, map-based social discovery prototype built with Expo, React Native and TypeScript. It explores connecting people through shared tastes, nearby discovery, chats, and anime/manga interests.

## Preview

<p>
  <img src="docs/screenshots/taste-match.png" width="250" alt="Shared tastes and common ground">
  <img src="docs/screenshots/taste-profile.png" width="250" alt="Taste profile preview">
  <img src="docs/screenshots/chat.png" width="250" alt="Example conversation">
</p>

Development screenshots from the Lay interface, using demonstration identities and content.

## Project work

- Designed a location-aware discovery experience with privacy-conscious map interactions.
- Implemented shared-interest discovery, taste cards and conversation screens.
- Built client-side state and service integrations, including Supabase database/auth architecture and AniList connectivity.
- Added schema migrations, privacy documentation and automated checks for important application behavior.

## Tech stack

| Layer | Tools |
| --- | --- |
| Mobile and web | Expo, React Native, React Native Web, TypeScript |
| Maps | MapLibre, MapTiler |
| Backend and auth | Supabase, PostgreSQL, Edge Functions |
| Account integrations | AniList (requires configuration) |
| Testing | Node.js test runner, TypeScript |
## Features

- Map and nearby discovery interfaces with privacy controls
- Taste matching and shareable cards
- Anonymous or contextual identities and conversations
- AniList account connection architecture
- Supabase migrations and authorization tests

## Run locally

Requires Node.js 24+ and npm. From this folder:

```bash
npm ci
npm run web
```

For Android development, use `npm run android` with an appropriate Expo/native environment. Run `npm run verify` to typecheck and run the included tests.

The source corresponds to the 0.2.4 preview. This is a development prototype. Some views contain demo data, and Spotify integration is exploratory. Hosted features require your own Supabase and MapTiler configuration. Copy `.env.example` to `.env.local` and fill in only public client values. Apply migrations in order to a fresh Supabase project you control.

## Hosted integrations

The portfolio copy intentionally removes the original deployment's public credentials, Expo project association, and pinned AniList deployment identifiers. To enable AniList, replace the placeholder host `https://lay-project.example.invalid` and placeholder app/client ID `00000` consistently in the client, Edge function source/bundle, tests, and check scripts with your own matching values. Register the callback and set provider secrets only on the server. Use a fresh database and new accounts. Do not reuse the copy to manage the original deployment.

## Structure

- `src/`: app screens, domain logic, API integration
- `assets/`: app icons
- `supabase/`: schema migrations and Edge function
- `tests/`: automated test suite
- `docs/`: privacy and feature notes

No private account files, API secrets, signed binaries or live user data are included.

