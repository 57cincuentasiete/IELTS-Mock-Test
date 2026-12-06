# Handoff

Running notes between agents (Claude Code, Codex, Antigravity). Newest first.

## 2026-12-06 — Antigravity (Two-mode main page: Show by Catalogue & Show by Type)

- Updated `#board` to offer 2 switchable modes (`#board/catalogue` and `#board/type`):
  - **Mode 1 — Show by Catalogue:** 3-column cascading catalogue (1st: Cambridge
    1–21, 2nd: Test 1–4 for the selected volume, 3rd: Listening, Reading,
    Writing, and Speaking for the selected test set).
  - **Mode 2 — Show by Type:** 4 dedicated side-by-side lists for **Listening**,
    **Reading**, **Writing**, and **Speaking** respectively across Cambridge 1–21.

## 2026-12-06 — Antigravity (Volume chooser -> Test Set chooser flow)

- Updated the landing view (`#board`) to first display a clean **Volume Chooser**
  grid of **Cambridge IELTS 1 to 21** (21 volumes).
- Clicking a volume opens `#volume/<1..21>`, which shows that volume's **4 Test
  Sets** (`Test 1` – `Test 4`) with prev/next volume buttons.
- Selecting a test set opens `#set/<book>/<test>` (Listening, Reading, Writing,
  Speaking module cards) and `#exam/<book>/<test>/<module>` (full-screen
  CD-IELTS exam shell).

## 2026-12-06 — Antigravity (initial CD-IELTS UI & Cambridge 1–21 board)

- Scaffolded the computer-delivered IELTS UI (modelled after `cdielts.gelielts.cn`)
  using plain HTML/CSS/ES modules and relative asset paths so it works under
  `https://www.57fiftyseven.top/ielts/` as well as standalone on Cloudflare Pages.
- Added the full **Cambridge IELTS 1 to 21** directory (4 test sets per book =
  84 sets total) with search, range filters, `1 → 21` / `21 → 1` sorting, and
  quick-jump book pills.
- Added the Set Overview (`#set/<book>/<test>`) and full-screen CD-IELTS Exam
  Shell (`#exam/<book>/<test>/<module>`) for Listening, Reading, Writing, and
  Speaking with countdown timer, split panes, question palette, Review flags,
  live Writing word counter, Text Size toggle, Help modal, and Hide Screen modal.
- All test contents are intentionally left blank (`hasContent: false`) awaiting
  upload under `data/tests/cambridge-<1..21>/test-<1..4>.json`.
