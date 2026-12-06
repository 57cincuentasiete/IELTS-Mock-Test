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

## Content store

Questions, answer documents, and audio recordings are stored behind one API.
The exam UI is unchanged; a later change can load a paper from this API.
Documents are JSON you supply. This repository does not include test papers.

| Content | Local (`npm run dev`) | Production |
| --- | --- | --- |
| Questions | `.data/library/questions/` | D1 binding `CONTENT_DB`, table `questions` |
| Answers | `.data/library/answers/` | D1 binding `CONTENT_DB`, table `answers` |
| Recordings | `.data/library/recordings/` | R2 binding `RECORDINGS`, key `recordings/<id>` (metadata in D1 table `recordings`) |

`GET /api/library` lists what is stored. Create a question or answer with `POST`
and a JSON object (`setId`, `module`, `title`, `body`). `setId` is `sample` or
`c<book>-t<test>` (books 1–21, tests 1–4). `module` is `listening`, `reading`,
`writing`, or `speaking`. `GET /api/questions?setId=c4-t1&module=listening&full=1`
returns the newest saved document for that set. Upload a recording with
`POST /api/recordings?setId=sample&module=listening&title=Practice` and an
audio body (`audio/webm`, `audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/mp4`,
or `audio/aac`). Fetch the bytes from `GET /api/recordings/<id>`.

The Pages Function is `functions/api/[[path]].js`. It also accepts the same
paths under `/ielts/api/` so the reverse proxy can forward them. Until the
bindings exist, those routes respond with `503` and the static site still loads.

Create the resources, apply `storage/schema.sql`, and add the bindings in
`wrangler.jsonc` (or in the Pages project settings) before production use:

```powershell
npx wrangler d1 create ielts-content
npx wrangler r2 bucket create ielts-recordings
npx wrangler d1 execute ielts-content --remote --file=storage/schema.sql
```

The Function also runs that schema on the first request once `CONTENT_DB` is
bound. Copy the database id into `wrangler.jsonc` as binding `CONTENT_DB`,
and add an R2 binding named `RECORDINGS` for bucket `ielts-recordings`.

## Deploying to Cloudflare Pages

1. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**,
   select `57cincuentasiete/IELTS-Mock-Test`.
2. Leave **Build command** blank and set **Build output directory** to `/`.
3. Copy the assigned `https://<your-project>.pages.dev` URL and set it as
   `IELTS_ORIGIN` in `57-own-website` (`wrangler.toml` / Cloudflare Pages
   **Settings → Environment variables**) so `www.57fiftyseven.top/ielts/`
   proxies to your deployment.
