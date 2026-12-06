# Handoff

Running notes between agents (Claude Code, Codex, Antigravity). Newest first.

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
