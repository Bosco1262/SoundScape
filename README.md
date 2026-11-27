# SoundScape

[English](README.md) | [简体中文](README_zh-CN.md)

A community-owned soundtrack for the real world. SoundScape lets people shape a shared background track for parks, neighborhoods, malls and other real places, then hear the winning song when they enter the area.

This repository now contains a runnable responsive Web MVP and an operations console for both mainland China and international markets. The original product concept remains unchanged: communities propose music, vote for one song per place, and turn physical space into a shared soundscape.

## What is implemented

- **Immersive map experience**: full-screen map, floating discovery panel, mobile bottom sheets and a persistent player.
- **Real place boundaries**: search OpenStreetMap POIs, import an available polygon, confirm it, or draw a polygon/circle manually. No fabricated POI outlines.
- **Community voting**: authenticated users can propose a song, support exactly one candidate per region, switch or revoke that vote. Seeded demos show deterministic tie-breaking.
- **Region versions**: once a region has votes, boundary changes are submitted for admin review instead of overwriting the public area.
- **Location and playback**: browser Geolocation, precision filtering, confirmed entry/exit, five overlap strategies, 30-second preview, explicit autoplay fallback, and a single-audio playback state machine.
- **Bound service continuation**: an unbound user gets a binding prompt after the preview. The labeled demo service resumes at 30 seconds and clearly indicates seek support. Real provider OAuth is intentionally gated until credentials are verified.
- **Dual-market provider registry**: global and mainland China profiles, map provider selection, per-market defaults, adapter states, preflight, history snapshots and rollback.
- **Admin console**: provider credentials (masked), enable/default/priority, connection checks, mapping coverage, rollback, region version review, user suspension, reports, audit and leaderboards.
- **Privacy by design**: no visits, continuous location trails, discovery history or playback history. Current proposals and active votes remain because they are required product data.

## Current verification scope

| Area | Status |
| --- | --- |
| Web core loop, admin, privacy | Implemented and tested locally |
| CARTO demo map | Verified in Chromium desktop and mobile viewport |
| MapTiler, Mapbox, AMap adapters | Implemented; live validation requires your keys and domain allowlists |
| Apple Search catalog and 30-second previews | Runtime fallback verified; terms and availability must be reviewed for your launch |
| Mock continuation | Verified from preview end to 30-second full playback |
| Spotify, Apple Music, QQ Music, NetEase Cloud Music | Adapter states and gates exist; real OAuth/full playback requires accounts, subscriptions or commercial approval |
| Chrome/Edge desktop, Android-size Chromium | Automated Playwright flows pass |
| Firefox, Safari and physical iOS/Android | Still require manual/device acceptance |
| Production deployment, legal review and load test | Not performed in this repository |

The app never claims that a Web page can continue geofencing or audio playback after the browser is closed or suspended. Those limitations are surfaced in the UI and documentation.

## Stack

- React 18, TypeScript, Vite 5, React Router, TanStack Query, Tailwind CSS
- MapLibre GL JS, AMap adapter, Turf.js
- Node.js, Express, Mongoose, MongoDB GeoJSON/2dsphere
- Zod shared contracts, Vitest, Supertest, Testing Library, Playwright
- pnpm workspace, Docker Compose, GitHub Actions

## Quick start

Prerequisites: Node.js 20+ (Node 24 verified), pnpm 12, and network access for the optional in-memory MongoDB binary.

```bash
pnpm install
pnpm dev
```

Open `http://localhost:5173`. The API runs at `http://localhost:4000/health`.

Without `MONGODB_URI`, development and tests start a local MongoDB replica set in memory. Data resets when the API restarts. The first run may download a MongoDB binary.

To use a persistent local database:

```bash
docker compose up -d
cp .env.example .env
# Set MONGODB_URI=mongodb://localhost:27017/soundscape?replicaSet=rs0
pnpm dev
```

Two authentication paths are available:

- **Email/password**: create a local account in the login dialog. Passwords are hashed with scrypt and sessions use an HttpOnly cookie. Add an email to server-side `ADMIN_EMAILS` to grant that local account admin access.
- **Demo login**: available only when `DEMO_MODE=true`. Enter any display name; tick “以管理员身份体验” for the admin console. No real password is requested.

Email verification, password reset and social/OIDC login are not included yet. Enable them or an external identity provider before a public production launch.

## Commands

```bash
pnpm dev                 # API + Web
pnpm typecheck
pnpm lint
pnpm test                # contract and API tests
pnpm --filter @soundscape/web test:coverage
pnpm --filter @soundscape/web exec playwright test --project=chromium
pnpm --filter @soundscape/web exec playwright test --project=mobile-chrome
pnpm build
```

The first Playwright run needs `pnpm --filter @soundscape/web exec playwright install chromium`.

## Environment

See `.env.example`. Important production values:

- `NODE_ENV=production`
- `DEMO_MODE=false`
- `MONGODB_URI`
- `WEB_ORIGIN`
- `TOKEN_ENCRYPTION_KEY`
- `ADMIN_EMAILS`
- Optional map keys: `MAPTILER_API_KEY`, `MAPBOX_ACCESS_TOKEN`, `AMAP_WEB_KEY`, `AMAP_SECURITY_CODE`
- Optional music keys: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`

Never expose private provider secrets to the browser. Admin credentials are stored server-side with AES-256-GCM when an encryption key is configured.

## Project structure

```text
frontend/                React Web and admin UI
backend/                 Express API, MongoDB models, provider registry
packages/contracts/      Shared Zod schemas and DTOs
docs/                    Research, architecture, API, testing, privacy, operations
.github/workflows/       CI quality gate
docker-compose.yml       Local MongoDB replica set
```

## Documentation

- [Competitive and provider research](docs/research.md)
- [Provider capabilities and switching](docs/providers.md)
- [Web geolocation and autoplay limits](docs/web-capabilities.md)
- [Architecture and domain rules](docs/architecture.md)
- [API contract](docs/api.md)
- [Testing and browser matrix](docs/testing.md)
- [Performance audit](docs/performance.md)
- [Privacy](docs/privacy.md)
- [Deployment and operations](docs/operations.md)

## Known limits

- A free Web presence cannot legally stream every mainstream full track to every visitor. This project defaults to 30-second previews and delegates full playback to a user-bound service.
- Spotify development mode is not a scalable public launch plan; Apple Music requires a paid developer membership and user subscription.
- YouTube requires a visible player and is not a hidden audio backend.
- OSM public tiles and Nominatim are not unlimited production infrastructure.
- Real mainland China music integration requires commercial authorization. QQ Music and NetEase adapters must remain unavailable until approval is complete.
- Browser location and autoplay require HTTPS, permission, prior user interaction and an active page.

## Attribution and license

Map demo rendering uses © OpenStreetMap contributors and © CARTO. POI search uses the OpenStreetMap Nominatim public service with attribution, throttling and a local cache.

Licensed under the Apache License 2.0. See [LICENSE](LICENSE).
