# WIRE

WIRE is an automated news prototype. It shows a newsroom-style homepage, an admin pipeline view, and a local demo feed that keeps generating new stories even when no API key is configured.

## What works now

- Public news homepage
- Article reader view
- Admin pipeline view
- Local demo auto-generation with no external key
- Future-ready remote feed support through `window.WIRE_CONFIG.apiBaseUrl`

## How to run

Run the local backend and frontend together:

```bash
npm start
```

Then open `http://localhost:3000`.

If you only want the static demo, open `index.html` directly in a browser. In that mode the app stays keyless and uses the local browser generator.

## RSS feeds

The backend reads `rss-feeds.json` from the project root if it exists.

- Edit that file to swap in better RSS sources.
- If the file is missing or invalid, the server falls back to built-in defaults.

## Future backend mode

When a backend is ready, return JSON from an endpoint like `/api/v1/articles`. The frontend uses the same-origin API automatically when it is served over `http://` or `https://`, and falls back to the local demo if the request fails or if the app is opened from `file://`.

### Backend contract

The server should return:

```json
{
	"articles": [],
	"trending": [],
	"ticker": [],
	"pipelineEvents": []
}
```

That is the shape the current frontend already understands.

## Notes

- Keep secret API keys on the server, not in the browser.
- The current frontend is designed to stay usable even before the backend exists.