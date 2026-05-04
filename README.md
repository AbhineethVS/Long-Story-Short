# Long Story Short

A small **progressive web app** that helps you **recap a TV series up to the exact episode you last watched**—plot turns, big canon beats, and major arcs—without spoiling what comes after.

The UI is **plain HTML, CSS, and JavaScript** (no React). Show and episode data come from the free **[TVMaze API](https://www.tvmaze.com/api)**. Optional AI recaps use **Claude** behind a **Vercel serverless** endpoint so your API key never ships to the browser.

---

## Features

- Search shows, pick **season and episode** as your stopping point (inclusive).
- Optional **specials** (TVMaze season `0`) via a checkbox.
- Builds a structured recap payload (titles, summaries when TVMaze has them, metadata counts).
- **Demo mode** when no recap URL is set—shows what would be sent without calling Claude.
- **PWA** basics: web manifest, icons, service worker for an installable feel on supported browsers.

---

## Run locally (front end only)

Use any static file server (service worker and TVMaze need **http(s)** or **localhost**, not `file://`):

```bash
npx serve .
```

Open the URL it prints (often `http://localhost:3000`).

---

## Configure the recap endpoint

In [`index.html`](index.html), set the global used by [`js/recap.js`](js/recap.js):

```html
<script>
  window.LSS_RECAP_API_URL = "";
</script>
```

- Leave **`""`** for **demo text** only (no Anthropic call).
- After you deploy the API (below), set it to your full recap URL, for example:
  - `https://your-project.vercel.app/api/recap`

Rebuild or redeploy the static site when you change this, unless you inject the variable another way.

---

## API route (`/api/recap`)

[`api/recap.js`](api/recap.js) is a **Vercel Node.js serverless function**:

- **Method:** `POST`
- **Body:** JSON from the app (same shape as `LSSPrompt.buildRecapPayload` in [`js/prompt.js`](js/prompt.js)).
- **Response:** `{ "recap": "..." }` on success.

### Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes (production) | Your Claude API key—set only in Vercel project settings (or `.env.local` for `vercel dev`). |
| `ANTHROPIC_MODEL` | No | Defaults to `claude-sonnet-4-20250514` if unset. Override if Anthropic renames models. |
| `ALLOW_ORIGIN` | No | CORS `Access-Control-Allow-Origin`. Default `*`. Tighten to your deployed site origin if you like. |

See [`.env.example`](.env.example) for a template. Do **not** commit real keys (`.gitignore` ignores `.env` and `.env.local`).

### Local API with Vercel CLI

From the project root:

```bash
npm i -g vercel
vercel login
vercel link   # once per project
```

Create `.env.local` with `ANTHROPIC_API_KEY=...`, then:

```bash
vercel dev
```

Visit the URL shown and point `LSS_RECAP_API_URL` at `http://localhost:3000/api/recap` (or whatever port `vercel dev` uses).

---

## Deploy on Vercel

1. Connect this repo (or run `vercel` from the CLI).
2. Add **`ANTHROPIC_API_KEY`** in **Project → Settings → Environment Variables**.
3. Deploy. Static assets and `api/recap.js` are picked up automatically from the repo layout.
4. Set **`LSS_RECAP_API_URL`** in `index.html` to `https://<your-deployment>.vercel.app/api/recap` and redeploy the front end (or use another hosting layer that serves the same HTML).

**Note:** Long prompts or very detailed recaps can hit **serverless time limits** on free tiers. If requests fail or truncate, try a smaller arc of episodes (earlier stopping point), a faster model via `ANTHROPIC_MODEL`, or a plan with a higher function duration.

---

## Project layout

```text
├── index.html           # App shell + LSS_RECAP_API_URL
├── manifest.webmanifest   # PWA manifest
├── sw.js                # Service worker (cached shell)
├── css/styles.css
├── js/
│   ├── tvmaze.js        # TVMaze API helpers
│   ├── prompt.js        # Episode filtering + recap payload
│   ├── recap.js         # POST to backend or demo text
│   └── app.js           # UI wiring
├── api/
│   └── recap.js         # Vercel: Claude proxy
├── icons/               # PWA icons
├── package.json         # Optional metadata (no build step for the static app)
└── .env.example
```

---

## Limitations and responsibility

- **TVMaze** often has **short or empty** per-episode summaries. The model may **fill gaps** from general knowledge; that can be wrong for niche details. Treat the recap as a **memory jog**, not a perfect episode guide.
- **Spoilers** are intended only **through** your chosen episode. The app sends that cutoff to the model; always verify against what you remember.

---

## License

No license is specified here; add one if you publish or share the repo.
