# Handoff

Running notes between agents (Claude Code, Codex, Antigravity). Newest first.

## 2026-12-07 — Antigravity (Summary-completion passages with inline blanks + word box)

- Extended `type: "notes"` in `assets/js/reading.mjs`, `assets/js/listening.mjs`,
  and `assets/css/style.css` with an optional bordered 3-column `wordBox`
  (`.gel-word-box`) so summary-completion questions always display the full
  summary passage with inline `[[n]]` blanks (both free-text summaries and
  word-box summaries).
- Converted the 4 Cambridge 21 Reading word-box summaries (`c21-t1` P3 Q31–36,
  `c21-t2` P3 Q30–35, `c21-t4` P2 Q14–19, `c21-t4` P3 Q27–32) in live D1 and
  bumped cache-busters to `v=20261207e`.

## 2026-12-07 — Antigravity (Boxed notes and summary completion form support + Cambridge 21 update)

- Added `type: "notes"` renderer (`notesBlock` in `assets/js/listening.mjs`,
  `readingNotesHtml` in `assets/js/reading.mjs`, `.gel-notes-card` /
  `.gel-notes-boxed` / `.gel-notes-sublist` in `assets/css/style.css`) to
  preserve boxed notes, subheadings, context bullets, nested dash subbullets,
  and summary paragraphs with inline `[[n]]` blanks.
- Updated all 10 Cambridge 21 note/summary completion forms across Tests 1–4
  Listening & Reading in live Cloudflare D1 (not committed to git) and bumped
  module cache-busters to `v=20261207d`.

## 2026-12-07 — Antigravity (Cache-bust ES module imports so table/flowchart/split renderers load immediately)

- Added `?v=20261207c` version query strings to all local ES module imports in
  `assets/js/app.mjs` and `assets/js/prep.mjs` (matching `index.html`) so
  browsers cannot serve stale cached `listening.mjs` / `reading.mjs` modules
  that missed the `table`, `flowchart`, and `.gel-figure-split` renderers.

## 2026-12-07 — Antigravity (Two-column split layout for Listening figure/map groups)

- Wrapped Listening groups (and parts) containing a `figure` in a responsive
  two-column `.gel-figure-split` layout (`assets/js/listening.mjs`,
  `assets/css/style.css`) with a sticky, viewport-fitted diagram column on the
  left and single-column questions on the right (collapsing to 1 column under
  900px) so maps/pictures and their questions stay visible together on one page.

## 2026-12-07 — Antigravity (Sheet/table, flow-chart, and group figure support + Cambridge 21 update)

- Added structured `table` (sheet/form), `flowchart`, and group-level `figure`
  rendering to `assets/js/listening.mjs`, `assets/js/reading.mjs`, and
  `assets/css/style.css` (zero inline styles, with inline `[[n]]` numbered blank
  inputs inside cells and flow-chart boxes).
- Updated live Cambridge IELTS 21 question sets in Cloudflare D1 (not committed
  to git) so tables/forms render as real sheets, flow-charts render as boxed
  arrow sequences, and pictures/maps/diagrams appear directly inline in their
  corresponding question groups and Writing Task 1 prompts.

## 2026-12-06 — Antigravity (Autoplay Listening recordings sequentially on Start)

- Sorted stored Listening recordings by Part order (`Part 1` → `Part 4`) in
  `data/catalog.mjs` (`loadStoredModuleContent`), attaching `audioTracks`
  alongside `audio`.
- Updated `assets/js/prep.mjs` (`#prep-begin` click) to stop any test sound and
  call `armListeningAutoplay()`, and updated `assets/js/listening.mjs`
  (`bindListeningPlayer`) to start playback automatically upon entering the
  Listening room and auto-advance sequentially through all part recordings.

## 2026-12-06 — Antigravity (Default board sequence to Descending)

- Changed `readStoredSequence()` in `assets/js/app.mjs` to default to `"desc"`
  (Cambridge 21 → 4) unless `"asc"` is explicitly stored in `sessionStorage`.

## 2026-12-06 — Antigravity (Multi-select MCQ checkbox layout with max limit)

- Combined multi-select groups (`Choose TWO/THREE/FOUR letters`, e.g. Questions
  21–22) in Listening and Reading (`assets/js/listening.mjs`,
  `assets/js/reading.mjs`, `assets/js/app.mjs`, `assets/css/style.css`) into a
  single CD-IELTS checkbox list under the grouped question numbers instead of
  repeating the same options per question.
- Enforced the maximum selection limit (`data-multi-max`) by disabling
  remaining unchecked options once the limit is reached and mapping selected
  options in order to the group's question numbers (`exam.answers[q1]`,
  `exam.answers[q2]`, …) for accurate scoring and footer progress.

## 2026-12-06 — Antigravity (Matching / select choices as CD-IELTS radio options)

- Replaced `<select>` dropdowns and the redundant top option list on `select`
  matching groups (`assets/js/listening.mjs`, `assets/js/reading.mjs`,
  `assets/css/style.css`) with the same clean CD-IELTS radio-button form used
  by MCQs (stripping leading letter prefixes on descriptive options while
  keeping the option letter/key as `value` for scoring, and wrapping compact
  bare-letter options inline via `.gel-choices-inline`).

## 2026-12-06 — Antigravity (CD-IELTS fill-in-the-blanks layout)

- Updated Listening and Reading fill-in-the-blanks (`gap`) questions
  (`assets/js/listening.mjs`, `assets/js/reading.mjs`, `assets/js/app.mjs`,
  `assets/css/style.css`) to match the CD-IELTS layout:
  - Single-column vertical stack for gap groups (`data-group-type="gap"`).
  - Question number centered inside each blank input box (`placeholder="<n>"`,
    bold grey) with no redundant external number badge.
  - Standalone gap prompts render the input box directly below the prompt;
    inline `_____` gaps embed the numbered input box directly in the sentence.
  - Standard uppercase IELTS word-limit directives in group instructions
    (e.g. `NO MORE THAN THREE WORDS AND / OR A NUMBER`, `ONE WORD ONLY`) are
    rendered bold.

## 2026-12-06 — Antigravity (CD-IELTS MCQ typesets and radio form)

- Refined Listening and Reading MCQ layout and typography (`assets/js/listening.mjs`,
  `assets/js/reading.mjs`, `assets/css/style.css`) to match the CD-IELTS paper layout:
  - Plain inactive question numbers with a thin rounded blue border only on the
    active question (`.gel-qnum.current`), shared across Listening and Reading.
  - Clean 2-column Listening MCQ grid with generous spacing, non-bold stems,
    non-italic group instructions, and custom minimal circular radio buttons.
  - Stripped redundant leading `A`/`B`/`C`/`D` option prefixes from MCQ radio
    labels while keeping `value="A"`..`"D"` intact for marking.

## 2026-12-06 — Antigravity (Two-level Resource Library catalogues)

- Redesigned the Resource Library (`#library`) in `assets/js/library.mjs`,
  `assets/js/app.mjs`, and `assets/css/style.css` into 3 stacked first-level
  catalogues (**Questions**, **Recordings**, **Answers**) with item counts,
  placing item lists and upload forms inside expandable secondary catalogues
  (`library-catalogue-body`), preserving open state across upload/delete.

## 2026-12-06 — Antigravity (Spoken headphone-check recording, no volume slider)

- Replaced the 440 Hz Listening headphone-check test tone with a spoken audio
  recording (`assets/audio/headphone-check.wav`: `"The price of the shirt is
  nine pounds and fifteen pence."`) with `speechSynthesis` fallback, and removed
  the volume slider from `assets/js/prep.mjs`.

## 2026-12-06 — Antigravity (Early-exit confirmation during active exam)

- Added exam-in-progress exit guards (`assets/js/app.mjs`) while
  `remainingSeconds > 0`:
  - `handleHashChange()` prompts `window.confirm` before leaving `#exam/...`
    via **Main Board**, browser Back (`←`), or manual hash navigation (using
    `formatTimer(...).precise` and restoring `state.examHash` via
    `history.pushState` if cancelled without losing timer/answers).
  - `beforeunload` prompts before closing or reloading the tab.
  - `finish-test` includes the remaining time in its confirmation prompt.

## 2026-12-06 — Antigravity (Strict official IELTS Writing rubric)

- Upgraded the `POST /api/writing/score` examiner system prompt
  (`functions/lib/ai.mjs`) to enforce official IELTS Academic Writing Band
  Descriptors (0–9 anchor rules, Task 1 overview / Task 2 position caps,
  under-length penalties, `(Task1 + 2 * Task2) / 3` weighting & `.25`/`.75`
  rounding, zero grade inflation, and prompt-injection guard).

## 2026-12-06 — Antigravity (API-key security hardening)

- Hardened `functions/lib/ai.mjs` against API-key exfiltration and leakage:
  - Pinned saved API keys to the saved Base URL origin across `PUT /api/ai/config`,
    `POST /api/ai/models`, and `POST /api/ai/test` (changing origin requires
    re-entering or clearing the key first).
  - Enforced `https://`-only Base URLs with embedded-credential rejection and
    SSRF private/loopback/metadata host blocking.
  - Set `redirect: "manual"` on all upstream fetches and scrubbed `apiKey` /
    `Bearer` / `sk-...` tokens from upstream error messages before returning JSON.
  - Tightened `maskApiKey` to reveal at most 3 prefix + 4 suffix characters.

## 2026-12-06 — Antigravity (Delete button on Exercise Log with board sync)

- Added `deleteAttempt` (`assets/js/log.mjs`) and `forgetFinish`
  (`assets/js/attempts.mjs`) to remove both the Exercise Log entry and its
  corresponding finish record on the main board.
- Added a **Delete** button (`data-action="delete-log-attempt"`) on both the
  Exercise Log list rows and the `#log/detail/<id>` page with a confirmation
  dialog (`window.confirm`) before deletion (`assets/js/app.mjs`,
  `assets/css/style.css`).

## 2026-12-06 — Antigravity (Detailed Exercise Logs on dedicated pages)

- Removed the `Raw score` column and inline expandable rows from the Exercise
  Log list (`assets/js/log.mjs`), replacing them with a **Details** (`View →`)
  link in each row pointing to `#log/detail/<id>`.
- Added dedicated detailed log pages (`renderExerciseLogDetailHtml` in
  `assets/js/log.mjs`, `#log/detail/<id>` route in `assets/js/app.mjs`,
  styles in `assets/css/style.css`):
  - Listening & Reading: **Time consumption**, **Raw score** (`X / 40`),
    **IELTS band**, and **Wrong answers** list (candidate answer vs. correct answer).
  - Writing: **Time consumption**, **AI model**, **IELTS band**, and full
    **AI model response** (criteria breakdown, general comment, per-task feedback,
    and actionable points).

## 2026-12-06 — Antigravity (Most recently finished wording & Show by Catalogue history)

- Updated `attemptSummaryParts` (`assets/js/attempts.mjs`) to prefix finish
  timestamps with `"Most recently finished <time>"` instead of `"Finished <time>"`,
  and removed the extra green pill badge (`assets/js/app.mjs`, `assets/css/style.css`).
- Kept finish history timestamps & bands displayed on **Show by Catalogue**
  (at both Test 1–4 and module rows) as well as **Show by Type**.

## 2026-12-06 — Antigravity (Add Test connection to AI Scoring Config)

- Added `POST /api/ai/test` (`functions/lib/ai.mjs`) to verify the configured or
  in-form API key, Base URL, retry policy, and selected model against
  `/chat/completions` and return `{ ok, model, latencyMs, reply }` (or
  actionable upstream error details).
- Added **Test connection** button and `#ai-test-result` live status banner to
  **AI Scoring Config** (`assets/js/ai-config.mjs`, `assets/js/app.mjs`,
  `assets/css/style.css`).

## 2026-12-06 — Antigravity (Fix HTTP 502 / Moonshot temperature compatibility)

- Removed hardcoded `temperature: 0.2` from `POST /api/writing/score`
  (`functions/lib/ai.mjs`) so `kimi-k3` and reasoning models accept the request
  with their valid default temperature.
- Surfaced concise upstream JSON error details (`HTTP <status>: <message>`)
  when a provider returns a non-2xx response.

## 2026-12-06 — Antigravity (AI Scoring Config API key persistence & masked key display)

- Fixed `#settings` API key loss across form re-renders (`assets/js/ai-config.mjs`, `assets/js/app.mjs`):
  - Preserved `pendingApiKey` in `#ai-api-key` `value` when clicking `+ Add model`, `Remove model`, or `Fetch available models`.
  - Added secure server auto-save on `#ai-api-key` `change` (stores key in D1 `ai_settings`, clears raw input, swaps in masked placeholder `sk-••••` with `has-saved-key` dark monospace styling in `assets/css/style.css`, and shows `"Use the existing saved API key."`).
  - Guarded `PUT /api/ai/config` (`functions/lib/ai.mjs`) and `readSettingsFormState()` against treating masked `•` strings as a new raw key.

## 2026-12-06 — Antigravity (Official IELTS Writing scoring & general comment on Finish test)

- Upgraded `POST /api/writing/score` (`functions/lib/ai.mjs`) to send the paper
  title, all Writing task questions, Task 1 visual/diagram `imageAlt`
  descriptions, candidate word counts, and both answers to the connected agent,
  evaluating strictly against official IELTS Academic Writing Band Descriptors
  (4 criteria + 1/3 Task 1 and 2/3 Task 2 weighting) and returning overall
  `band`, `criteria`, per-task `tasks`, `generalComment`, and `comments`.
- Updated the Writing finish & result flow (`assets/js/app.mjs`,
  `assets/js/result.mjs`, `assets/js/attempts.mjs`, `assets/js/log.mjs`,
  `assets/css/style.css`):
  - Syncs active editor text on Part switch, Finish test, and timer expiry (`openMarkedResult`).
  - Displays the overall Practice band, 4-criterion breakdown, General comment,
    per-task feedback, and a **Try again** button for transient upstream errors
    (without misleading config links on empty submissions).
  - Caches scored Writing results per submission and guards async scoring with
    a request sequence token (`writingScoreSeq`) to prevent stale overwrites or
    duplicate paid API calls when navigating back.
  - Updates the existing attempt & Exercise Log entry's band in-place when AI
    scoring finishes (no duplicate finish rows).
- Hardened `functions/lib/ai.mjs` response parsing & input sanitization:
  - Prevents duplicate `comment` rendering across `generalComment` and `comments`,
    accepts `"Band X.X"` strings and `overall_comment`/`feedback` aliases,
    derives weighted `(Task1 + 2*Task2) / 3` bands from `tasks` when top-level
    `band` is omitted, and filters non-object items from `payload.tasks`.

- Removed `#set/<book>/<test>` overview pages; Back on `#prep` now returns
  directly to `#board`.
- Moved the 3 main-board entrances (`Resource library`, `AI Scoring Config`,
  `Exercise Log`) to the bottom of the test list (`.board-entrances`).

## 2026-12-06 — Antigravity (AI Scoring Config panel & Writing scorer)

- Replaced fixed Kimi config with a user-configurable **AI Scoring Config** panel
  at `#settings` (`assets/js/ai-config.mjs`) with an entrance on the main board
  and footer. All fields start blank waiting for the user to fill:
  - **API key** (stored server-side in D1 `ai_settings` / local `.data/library/ai-settings.json`,
    never returned in plaintext; displays masked preview + `"Use the existing saved API key."`).
  - **Base URL**, **Retry policy** (`default`, `none`, `aggressive`), and
    **Models** catalog (**Restore defaults**, **Fetch available models**, **+ Add model**).
- Added server-side endpoints (`functions/lib/ai.mjs`, `functions/lib/ai-store.mjs`)
  routed in `functions/api/[[path]].js` and `scripts/dev-server.mjs`:
  `GET/PUT /api/ai/config`, `POST /api/ai/models`, and `POST /api/writing/score`.
- Wired **Finish test** on Writing (`assets/js/app.mjs`, `assets/js/result.mjs`)
  to score compositions via `/api/writing/score` and display the **Practice band**,
  short **comments**, and the disclaimer `"This is practice feedback, not an official IELTS mark."`
  (or a clear unavailable message linking to `#settings` when unconfigured).

## 2026-12-06 — Antigravity (Cloudflare D1/R2 bindings + Resource Library & Exam API wiring)

- Provisioned Cloudflare D1 database `ielts-content` (`8001f1c4-39cb-4635-a582-3311ac83af0d`),
  applied `storage/schema.sql`, created R2 bucket `ielts-recordings`, and wired
  both `CONTENT_DB` and `RECORDINGS` bindings in `wrangler.jsonc`.
- Wired `#library` (`assets/js/library.mjs` + `assets/js/app.mjs`) to `./api/library`,
  `./api/questions`, `./api/answers`, and `./api/recordings` so users can list,
  upload (JSON files/paste or audio files), play recordings, and delete stored
  items directly from the Resource Library page.
- Added `loadStoredModuleContent` in `data/catalog.mjs` and wired `#exam/...`
  in `assets/js/app.mjs` to load uploaded question papers, merge uploaded answer
  keys for automatic Listening/Reading band marking, and attach uploaded Listening
  recordings automatically.

## 2026-12-06 — Grok (Listening and Reading are marked)

- Finish test on Listening or Reading opens `#result/<book>/<test>/<module>`.
  Each of the 40 questions is one raw mark. The band uses the published
  Listening table and the published Academic Reading table.
- A paper needs `answerKey` (or `answer` on each question). Without a key the
  result screen does not invent a score. Writing and Speaking are not marked.
- When a band is calculated it is stored on the Test 1–4 finish line. The
  Exercise Log still records the finish. The book-board pager and the resource
  library entrance are unchanged.
- Original fixture, not a published paper: `data/tests/fixtures/marking.json`.
  `#result/fixture/listening` scores 32/40, band 7.5.
  `#result/fixture/reading` scores 32/40, band 7.0.

## 2026-12-06 — Grok (Exercise Log on the main board)

- The board and the footer open `#log`, beside the resource library. Time order
  lists each finish, newest first. Test order groups those same records under
  each finished test, from Cambridge 4 upward. Each record shows the finish
  time, the module's practice length, the time the timer ran, and a blank band.
- Nothing finished shows an empty state. Confirming Finish test writes the log
  to `localStorage` (`ielts-mock-exercise-log`) and still writes
  `ielts.mock.attempts` for the Test 1–4 finish line. Cancelling, or leaving
  without finishing, does not. Answers and question text are not stored.
- On a narrow screen each finish is a stacked card so the length, time, and
  band stay on the page.

## 2026-12-06 — Grok (Order button labels)

- The book-order button reads **Ascending** when the catalogue runs Cambridge
  4 through 21, and **Descending** when it runs 21 through 4. It still toggles
  that order and keeps the choice for the browser session.

## 2026-12-06 — Grok (Pages production config)

- `wrangler.jsonc` no longer sets `observability`. Cloudflare Pages rejects
  that field, and the production build stopped before the library entrance
  and sequence control could go live.

## 2026-12-06 — Grok (Finished attempts on Test 1–4)

- Confirming **Finish test** stores the book, test, module, and finish time in
  `localStorage` (`ielts.mock.attempts`). Answers and question text are not stored.
- Show by Type lists Test 1–4 with Start. Each line shows the latest finish time
  for that paper. The IELTS band is shown only when that attempt already has one.
- No scoring engine. A missing band leaves the time on its own.

## 2026-12-06 — Grok (Resource library entrance)

- The main board has a Resource library entrance (`#library`) for questions,
  recordings, and answers. Each shelf is empty. This page does not score,
  log exercises, or add a finish-time row. The sequence control and the
  content store are unchanged.

## 2026-12-06 — Grok (Content store)

- Questions and answer documents can be stored through `/api/questions` and
  `/api/answers`. Recording bytes go through `/api/recordings`. In production
  those use D1 (`CONTENT_DB`) and R2 (`RECORDINGS`); locally `npm run dev`
  writes `.data/library`. Nothing from a Cambridge book is included. Bind the
  database and bucket (see README) before the API works on Pages.

## 2026-12-06 — Grok (Board sequence button)

- The book board pager has a Sequence control beside Prev, the page numbers,
  and Next. It switches the catalogue between Cambridge 4 → 21 and 21 → 4.
  The choice is stored in sessionStorage for the browser session. Show by
  Type uses the same book order.

## 2026-12-06 — Grok (Speaking uses the same exam bar)

- Speaking uses the pale bar, a part card, and the bottom part list. Part 1
  and Part 3 show the interview prompts. Part 2 keeps the cue card, the
  preparation clock, and the local recording control.

## 2026-12-06 — Grok (Cambridge 1–3 removed)

- The board lists Cambridge IELTS 4–21 only (72 sets). Books 1, 2, and 3 no
  longer resolve from the catalogue or from a direct set link.

## 2026-12-06 — Grok (Exact time on hover)

- The pale-bar clock still reads whole minutes. Pointing at it switches the
  line to the exact time left, such as “29 : 46 remaining”.

## 2026-12-06 — Grok (Writing matches the split answer view)

- Writing uses the pale bar, a part card (“You should spend about 20 minutes on
  this task. Write at least 150 words.”), the prompt on the left, and the
  answer box with “Word count:” on the right. The bottom bar lists Part 1 and
  Part 2. The sample task stays the library-visits chart.

## 2026-12-06 — Grok (Demo pages removed)

- `#demo/listening`, `#demo/reading`, `#demo/writing`, and `#demo/speaking` no
  longer open a page. The Practice sample row is gone from the board. Sample
  JSON files remain as content templates.

## 2026-12-06 — Grok (Reading matches the pink split view)

- Reading uses the same pale bar as Listening: name, minutes remaining, Finish
  test, and the icon cluster. A part card says “Read the text below and answer
  questions 1 - 13.” The passage is on the left and the questions are a plain
  list on the right. The sample passage stays “Bees in the City”.

## 2026-12-06 — Grok (Listening bottom bar)

- Listening now has the bottom bar from the familiarisation view: the open
  part lists its question numbers, the other parts show how many are answered
  (“0 of 10”), and the arrows sit above the right end of the bar.

## 2026-12-06 — Grok (Listening answer screen matches the pink view/1 layout)

- Listening uses the pale bar: candidate name, minutes remaining, speaker status,
  Finish test, and the icon cluster. The part sits in a bordered card
  (“Part 1” / “Listen and answer questions 1 - 10.”). Questions sit in two
  columns, with the number in a square and plain radio options.
- The sample questions stay original (Riverside pottery workshop). The pencil
  opens the practice script. The menu switches parts. Reading and Writing keep
  their split rooms.

## 2026-12-06 — Grok (Answer areas matched to the CD-IELTS test views)

- Listening answers are on the question paper: gaps, radios, and selects in the
  part that is open, with the current line highlighted. This follows
  `cdielts.gelielts.cn/tests/view/1`.
- Reading keeps the passage on the left and accordion questions on the right,
  and Writing keeps the task on the left and the answer on the right. Both
  panes can be dragged wider or narrower, as on views 2 and 3.
- The bottom bar lists every question number, grouped by part.

## 2026-12-06 — Grok (Test preparation and ready Listening, Writing, Speaking rooms)

- Every Start link now opens `#prep/<book>/<test>/<module>` (sample: `#prep/0/0/<module>`).
  The candidate confirms the instructions first. Listening plays a test tone; Speaking
  can check the microphone. Start then goes to `#exam/...` or `#demo/<module>`.
- Listening, Writing, and Speaking rooms take the same JSON shapes as the Reading
  sample. Templates: `data/tests/sample/listening.json` (40 original questions, map,
  practice script until an `audio` file is set), `writing.json` (chart + essay),
  `speaking.json` (interview, cue card with a 1-minute clock, local recording that
  is not uploaded). A combined test file may also use `listening` / `reading` /
  `writing` / `speaking` keys. `loadModuleContent` in `data/catalog.mjs` loads them.
  Cambridge 1–21 stay `hasContent: false`.
- The board has a Practice sample row. The dev server sends the same security
  headers as `_headers`. Speaking playback needs `media-src blob:`.
- On a narrow screen the exam shell stays one viewport tall: stacked panes scroll
  inside the shell and the question palette stays on screen.

## 2026-12-06 — Antigravity (Reading UI modelled on cdielts.gelielts.cn)

- New `assets/js/reading.mjs`: Reading exam room with split passage / questions
  cards (rounded, white, independently scrollable), accordion question cards
  (number + text + per-question Review checkbox, answer control shown for the
  open question), right-click **Highlight / Clear highlight / Notes** on the
  passage (yellow highlight, draggable yellow sticky notes), and question types
  `tfng`, `yesno`, `gap`, `mcq`, `select`.
- Top bar now matches the original: dark bar with coloured text (candidate text
  `#d1f0ce`, timer text `#fff0bd`, red `#ff3333` under 5 minutes) and light Help
  buttons.
- Preview URL: `#demo/reading` loads `data/tests/sample/reading.json` (original
  sample text). That file is also the **template for uploads**
  (`data/tests/cambridge-<n>/test-<m>.json`); set `hasContent: true` for the set in
  `data/catalog.mjs` to load it. Questions missing from the JSON still render as
  plain answer slots.
- The live Reading test on cdielts.gelielts.cn requires registration, so layout
  was taken from its public `gel.css` (`.exercises`, `.reading-text`,
  `.reading-questions`, `.accordion.questions`, `.note`, highlight colours).

## 2026-12-06 — Antigravity (Parallel two-mode main page: nested 3-level catalogue & 4 type tabs with list below)

- Updated `#board` with two parallel top-level mode tabs (`#board/catalogue` and
  `#board/type/<module>`):
  - **Mode 1 — Show by Catalogue:** 3-level nested expandable tree — 1st-level
    lists **Cambridge 1–21**; clicking a volume expands its 2nd-level **Test 1–4**;
    clicking a test expands its 3rd-level **Listening, Reading, Writing, and
    Speaking** rows.
  - **Mode 2 — Show by Type:** 4 horizontal type tabs (**Listening**, **Reading**,
    **Writing**, **Speaking**), rendering the selected type's practice test list
    full-width directly below as clean parallel horizontal lines (`Test 1`–`Test 4`).
- Removed the Filter/Range/Order card, the `1st Level › 2nd Level › 3rd Level`
  legend bar, all `"Blank"` / `"Contents Blank"` badges, and redundant repeated
- Added bottom pagination (`← Prev`, page numbers, `Next →`) to both modes
  (7 volumes/page = 3 pages in Show by Catalogue; 3 volumes/page = 7 pages in
  Show by Type) so lists stay compact without long vertical scrolling.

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
