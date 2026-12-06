# Agent instructions

Shared instructions for AI coding agents working on `IELTS-Mock-Test`
(Claude Code, OpenAI Codex, Google Antigravity).

## Project

Computer-delivered IELTS Mock Test platform deployed on Cloudflare Pages and
reverse-proxied at `https://www.57fiftyseven.top/ielts/` by the `57-own-website`
Worker (`IELTS_ORIGIN`).

- Plain HTML/CSS/JS (ES modules), zero npm dependencies, no build step.
- **Keep asset and data URLs relative** (`./assets/...`, `./data/...`) and use
  hash routes (`#board`, `#set/<book>/<test>`, `#exam/<book>/<test>/<module>`)
  so the app works identically at `/` on `*.pages.dev` and at `/ielts/` on
  `www.57fiftyseven.top`.
- `_headers` enforces a strict CSP (`style-src 'self'; script-src 'self'`), so
  avoid inline `<script>` blocks and inline `style="..."` attributes.

## Layout

- `index.html` — CD-IELTS shell (brand header, main mount, footer, modals).
- `assets/css/style.css` — CD-IELTS / GEL-inspired design tokens, board grid,
  and split-pane exam room styles.
- `assets/js/app.mjs` — hash router, Cambridge 1–21 board, set overview, and
  interactive exam chrome (timer, part/question palette, review flags, word count).
- `data/catalog.mjs` — Cambridge IELTS 1–21 × Tests 1–4 catalog (`hasContent`
  flags and `loadTestSetContent` loader).
- `data/tests/` — target directory for uploaded test content
  (`data/tests/cambridge-<1..21>/test-<1..4>.json`).
- `scripts/dev-server.mjs` — local preview server (`npm run dev` on `:8788`).
  The same server answers `/api/questions`, `/api/answers`, and `/api/recordings`
  from `.data/library` (not committed).
- `functions/` — Cloudflare Pages Function for that API. Questions and answer
  documents use D1 (`CONTENT_DB`); recording bytes use R2 (`RECORDINGS`).
- `storage/schema.sql` — D1 schema. It must match `functions/lib/schema.mjs`.
- `tests/smoke.test.mjs` — automated integrity checks (`npm test`).

## Working alongside other agents

1. At session start, run `git fetch`, `git status`, and read `HANDOFF.md`.
2. Run `npm test` before committing.
3. At session end, add a concise note to `HANDOFF.md`.
