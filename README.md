# IELTS Mock Test (Cambridge 1–21)

Computer-delivered IELTS practice environment served at
`https://www.57fiftyseven.top/ielts/`.

## Features

- **CD-IELTS Visual Interface:** Modelled after the official computer-delivered
  IELTS / GEL IELTS interface (`#E31837` crimson strip, `#414042` charcoal bars,
  `#ebeff0` slate canvas, `#d1f0ce` candidate badge, `#fff0bd` timer pill, split
  scrollable Reading & Writing panes, bottom question palette with Review flags,
  Text Size switcher, Help & Hide Screen modals).
- **Cambridge IELTS 1–21 Directory:** Lists all 21 books, each with **4 test
  sets** (Tests 1–4, 84 sets total), search, book-range filter, and quick-jump bar.
- **Ready for Content Upload:** All 84 test sets currently display clean blank
  placeholders (`hasContent: false` in `data/catalog.mjs`). Upload JSON content
  under `data/tests/cambridge-<1..21>/test-<1..4>.json` when ready.

## Local Preview & Tests

```powershell
npm run dev    # http://127.0.0.1:8788/
npm test       # runs tests/smoke.test.mjs
```

To test through the `57-own-website` `/ielts/` reverse proxy locally, add
`IELTS_ORIGIN=http://127.0.0.1:8788` to `57-own-website/.dev.vars` and run both
dev servers.

## Deploying to Cloudflare Pages

1. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**,
   select `57cincuentasiete/IELTS-Mock-Test`.
2. Leave **Build command** blank and set **Build output directory** to `/`.
3. Copy the assigned `https://<your-project>.pages.dev` URL and set it as
   `IELTS_ORIGIN` in `57-own-website` (`wrangler.toml` / Cloudflare Pages
   **Settings → Environment variables**) so `www.57fiftyseven.top/ielts/`
   proxies to your deployment.
