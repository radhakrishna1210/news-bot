# WIRE — Automated News

WIRE is an automated newsroom prototype. It serves a newspaper-style front page, a full-article reading view, and an admin "pipeline" dashboard that shows AI desks drafting, verifying, and publishing stories in real time.

It runs with **zero configuration and no API keys**. A small Node backend keeps the feed alive two ways: it pulls live items from public RSS feeds, and — whenever no fresh RSS items arrive — it generates template stories on a timer so the newsroom never looks empty. The architecture is built so a real LLM or news service can be dropped in later behind the same API, without touching the frontend.

## Features

- **Public homepage** — hero feature, secondary features, and a category grid, plus a live market ticker, trending list, and "desk" sidebar.
- **Article reader** — full story view with byline, AI desk attribution, confidence score, and source provenance.
- **Admin pipeline view** — live activity log, desk status table, RSS source health, and a manual "generate article" control.
- **Live RSS ingestion** — pulls and parses real items from configurable feeds (Hacker News, BBC World, NPR Business, NASA, etc.).
- **Keyless auto-generation** — deterministic template stories are produced on a timer so the demo works offline / with no key.
- **Light & dark themes** plus layout tweaks via the in-page tweaks panel.

## Tech stack

- **Backend:** plain Node.js (`http`, `fs`) — no framework, no dependencies. Serves static files and a small JSON API.
- **Frontend:** React 18 + Babel Standalone loaded from CDN and compiled in the browser. **No build step** — `.jsx` files are served and transpiled live.
- **State/data:** in-memory on the server; the browser fetches the API when served over HTTP, or falls back to a local generator when opened from `file://`.

## Getting started

Requires **Node.js 18+** (the backend uses the built-in `fetch`).

```bash
npm start
```

Then open <http://localhost:3000>.

> **Static-only mode:** you can also open `index.html` directly in a browser. With no backend, the app stays keyless and uses the in-browser demo generator.

## Project structure

```
server.js          Node backend: static server + JSON API + RSS/auto pipeline
index.html         Page shell, design tokens, and all CSS
app.jsx            Root React app and view routing (home / read / admin)
components.jsx     UI components (cards, ticker, sidebar, admin panels)
wire-store.jsx     Client data store + API/local-feed switching
data.jsx           Seed/fallback data for the static mode
tweaks-panel.jsx   In-page theme & layout controls
rss-feeds.json     Editable list of RSS sources
.env.example       Documented configuration defaults
```

## API

The backend exposes a small versioned API under `/api/v1`:

| Method | Endpoint                  | Description                                              |
| ------ | ------------------------- | ------------------------------------------------------- |
| GET    | `/api/v1/articles`        | Full feed payload (articles, trending, ticker, pipeline, RSS status). |
| GET    | `/api/v1/health`          | Health check with mode, article count, and RSS status.  |
| POST   | `/api/v1/admin/generate`  | Manually generate one new article.                      |

The frontend uses the same-origin API automatically when served over `http(s)`, and falls back to the local demo generator if a request fails or the app is opened from `file://`.

### Feed payload shape

```json
{
  "articles": [],
  "trending": [],
  "ticker": [],
  "pipelineEvents": [],
  "rssStatus": [],
  "sourceMode": "local",
  "generatedAt": "..."
}
```

## RSS feeds

The backend reads `rss-feeds.json` from the project root if it exists. Each entry looks like:

```json
{
  "name": "BBC World",
  "url": "https://feeds.bbci.co.uk/news/world/rss.xml",
  "category": "world",
  "kicker": "World",
  "bot": "vega"
}
```

- Edit the file to swap in your own sources.
- If the file is missing or invalid, the server falls back to built-in defaults.
- Feeds are re-fetched on a timer; on each cycle, if no new RSS items arrive, one template story is generated instead.

## Configuration

All settings are optional and read from the environment (see `.env.example`). Defaults:

| Variable                       | Default  | Description                                      |
| ------------------------------ | -------- | ------------------------------------------------ |
| `PORT`                         | `3000`   | Port the backend listens on.                     |
| `AUTO_GENERATE_EVERY_MS`       | `45000`  | How often a template story is auto-generated.    |
| `WIRE_RSS_REFRESH_EVERY_MS`    | `1200000`| How often RSS feeds are re-fetched (20 min).     |
| `WIRE_RSS_REQUEST_TIMEOUT_MS`  | `12000`  | Per-request timeout when fetching a feed.        |
| `WIRE_SOURCE_MODE`             | `local`  | Source-mode label exposed in the feed payload.   |

Copy `.env.example` to `.env` to override any of these. The real `.env` is gitignored and never committed.

## Future backend mode

The frontend already understands the feed shape above, so a production pipeline only needs to return that JSON from `/api/v1/articles` — no UI rewrite required. Keep any secret API keys on the server, never in the browser.

## Notes

- This is a prototype: server state is in-memory and resets on restart.
- The app is designed to stay usable even before any real news/LLM integration exists.
