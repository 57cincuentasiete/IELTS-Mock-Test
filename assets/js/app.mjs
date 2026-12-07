import {
  CAMBRIDGE_BOOKS,
  MODULES,
  MODULE_ORDER,
  getBook,
  getTestSet,
  loadModuleContent,
  loadStoredModuleContent,
} from "../../data/catalog.mjs?v=20261207d";
import {
  renderReadingWorkspaceHtml,
  renderReadingQuestionsHtml,
  renderReadingRoomHtml,
  bindReadingInteractions,
  closeReadingUi,
} from "./reading.mjs?v=20261207d";
import {
  renderListeningWorkspaceHtml,
  renderListeningRoomHtml,
  renderListeningFooterHtml,
  bindListeningPlayer,
  captureListeningPlayback,
  closeListeningUi,
} from "./listening.mjs?v=20261207d";
import { renderWritingWorkspaceHtml, renderWritingRoomHtml, bindWritingEditor } from "./writing.mjs?v=20261207d";
import { renderSpeakingWorkspaceHtml, renderSpeakingRoomHtml, bindSpeakingRoom, closeSpeakingUi } from "./speaking.mjs?v=20261207d";
import { renderPrepHtml, bindPrep, closePrepUi } from "./prep.mjs?v=20261207d";
import {
  renderLibraryEntranceHtml,
  renderLibraryHtml,
  fetchLibrary,
  uploadLibraryDocument,
  uploadLibraryRecording,
  deleteLibraryItem,
} from "./library.mjs?v=20261207d";
import { bindSplit } from "./split.mjs?v=20261207d";
import { attemptSummaryParts, forgetFinish, latestAttempt, loadAttempts, mostRecentAttempt, rememberFinish } from "./attempts.mjs?v=20261207d";
import {
  loadAttempts as loadLogAttempts,
  saveAttempt,
  deleteAttempt,
  updateAttemptDetails,
  buildAttempt,
  renderExerciseLogHtml,
  renderExerciseLogDetailHtml,
  renderExerciseLogEntryHtml,
} from "./log.mjs?v=20261207d";
import { collectAnswerKey, scorePaper } from "./score.mjs?v=20261207d";
import { renderResultHtml } from "./result.mjs?v=20261207d";
import {
  renderAiConfigEntranceHtml,
  renderAiConfigHtml,
  renderApiKeyStatusHtml,
  fetchAiConfig,
  saveAiConfig,
  fetchProviderModels,
  testAiConnection,
  scoreWritingComposition,
} from "./ai-config.mjs?v=20261207d";

function resolveSet(bookNumber, setNumber) {
  return getTestSet(bookNumber, setNumber);
}

function moduleContentPath(set, moduleKey) {
  if (!set) return null;
  if (set.contentPaths && set.contentPaths[moduleKey]) return set.contentPaths[moduleKey];
  return set.contentPath || null;
}

function prepHash(bookNumber, setNumber, moduleKey) {
  return `#prep/${bookNumber}/${setNumber}/${moduleKey}`;
}

const root = document.getElementById("main-root");
const hideScreenModal = document.getElementById("hide-screen-modal");
const helpModal = document.getElementById("help-modal");

const SEQUENCE_STORAGE_KEY = "ielts-board-sequence";

function readStoredSequence() {
  try {
    return sessionStorage.getItem(SEQUENCE_STORAGE_KEY) === "asc" ? "asc" : "desc";
  } catch {
    return "desc";
  }
}

function rememberSequence(order) {
  const next = order === "desc" ? "desc" : "asc";
  state.sortOrder = next;
  try {
    sessionStorage.setItem(SEQUENCE_STORAGE_KEY, next);
  } catch {
    // Storage can be blocked. The in-memory choice still holds for this visit.
  }
}

const state = {
  // Parallel main-page modes: "catalogue" (Mode 1) | "type" (Mode 2)
  boardMode: "catalogue",

  // Mode 1 (Show by Catalogue): 3-level nested expandable tree state
  expandedBooks: new Set(), // Set of bookNumber (1..21)
  expandedSets: new Set(), // Set of "bookNumber-setNumber" (e.g. "1-2")

  // Mode 2 (Show by Type): active type tab ("listening" | "reading" | "writing" | "speaking")
  selectedType: "listening",

  // Pagination state (1-indexed)
  cataloguePage: 1,
  typePage: 1,

  // Shared board filters
  searchQuery: "",
  rangeFilter: "all", // "all" | "1-7" | "8-14" | "15-21"
  sortOrder: readStoredSequence(), // "asc" (4 -> 21) | "desc" (21 -> 4)

  // Active exam state
  exam: null,
  timerInterval: null,
  fontScale: "md", // "md" | "lg" | "xl"
  aiConfig: null,
  lastWritingSubmission: null,
  writingScoreSeq: 0,
  examHash: "",
  allowExamLeave: false,
  revertingExamHash: false,
};

function isExamInProgress() {
  return Boolean(state.exam && Number(state.exam.remainingSeconds) > 0 && !state.allowExamLeave);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function savedAttempts() {
  try {
    return loadAttempts(globalThis.localStorage);
  } catch {
    return [];
  }
}

function attemptMetaHtml(attempt) {
  const parts = attemptSummaryParts(attempt);
  if (!parts) return "";
  const band = parts.band ? `<span class="attempt-band">${escapeHtml(parts.band)}</span>` : "";
  return `<span class="type-below-test-meta"><span class="attempt-finished">${escapeHtml(parts.finished)}</span>${band}</span>`;
}

function countWords(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return {
    coarse: mins > 0 ? `${mins} minute${mins === 1 ? "" : "s"} left` : `${secs} seconds left`,
    precise: `${mm}:${ss} remaining`,
    warning: safe <= 5 * 60,
  };
}

function stopExamTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function startExamTimer() {
  stopExamTimer();
  state.timerInterval = setInterval(() => {
    if (!state.exam || state.exam.paused) return;
    if (state.exam.remainingSeconds > 0) {
      state.exam.remainingSeconds -= 1;
      updateTimerDom();
      if (state.exam.remainingSeconds === 0) {
        stopExamTimer();
        openMarkedResult();
      }
    } else {
      stopExamTimer();
      openMarkedResult();
    }
  }, 1000);
}

function updateTimerDom() {
  if (!state.exam) return;
  const t = formatTimer(state.exam.remainingSeconds);
  const gel = document.getElementById("gel-time");
  if (gel) {
    const safe = Math.max(0, Math.floor(state.exam.remainingSeconds));
    const mins = Math.ceil(safe / 60);
    const exactMins = Math.floor(safe / 60);
    const exactSecs = String(safe % 60).padStart(2, "0");
    const paused = state.exam.paused ? " (Paused)" : "";
    const coarse =
      safe < 60
        ? `${safe} second${safe === 1 ? "" : "s"} remaining`
        : `${mins} minute${mins === 1 ? "" : "s"} remaining`;
    const precise = `${exactMins} : ${exactSecs} remaining`;
    gel.innerHTML = `<span class="coarse">${escapeHtml(coarse + paused)}</span><span class="precise">${escapeHtml(precise + paused)}</span>`;
    gel.classList.toggle("warning", t.warning);
  }
  const btn = document.getElementById("exam-timer-btn");
  if (!btn) return;
  const pauseTag = state.exam.paused ? " (Paused)" : "";
  btn.classList.toggle("warning", t.warning);
  btn.innerHTML = `<span class="coarse">${escapeHtml(t.coarse + pauseTag)}</span><span class="precise">${escapeHtml(t.precise + pauseTag)}</span>`;
}

/* ---------- Routing ---------- */

function parseRoute(hash) {
  const clean = (hash || "#board").replace(/^#\/?/, "").trim();
  if (!clean || clean === "board" || clean === "board/catalogue") {
    return { view: "board", mode: "catalogue" };
  }
  if (clean === "board/type") {
    return { view: "board", mode: "type", typeKey: state.selectedType };
  }
  const typeMatch = clean.match(/^board\/type\/([a-z]+)$/);
  if (typeMatch && MODULES[typeMatch[1]]) {
    return { view: "board", mode: "type", typeKey: typeMatch[1] };
  }
  if (clean === "library") {
    return { view: "library" };
  }
  if (clean === "settings") {
    return { view: "settings" };
  }
  const detailMatch = clean.match(/^log\/detail\/(.+)$/);
  if (detailMatch) {
    return { view: "log-detail", attemptId: decodeURIComponent(detailMatch[1]) };
  }
  if (clean === "log" || clean === "log/time") {
    return { view: "log", mode: "time" };
  }
  if (clean === "log/test") {
    return { view: "log", mode: "test" };
  }
  const prepMatch = clean.match(/^prep\/(\d+)\/(\d+)\/([a-z]+)$/);
  if (prepMatch && MODULES[prepMatch[3]]) {
    const bookNumber = Number(prepMatch[1]);
    const setNumber = Number(prepMatch[2]);
    if (getTestSet(bookNumber, setNumber)) {
      return {
        view: "prep",
        bookNumber,
        setNumber,
        moduleKey: prepMatch[3],
      };
    }
  }
  const fixtureResult = clean.match(/^result\/fixture\/(listening|reading)$/);
  if (fixtureResult) {
    return { view: "fixture-result", moduleKey: fixtureResult[1] };
  }
  const resultMatch = clean.match(/^result\/(\d+)\/(\d+)\/(listening|reading|writing)$/);
  if (resultMatch) {
    const set = getTestSet(resultMatch[1], resultMatch[2]);
    if (set) {
      return {
        view: "result",
        bookNumber: set.bookNumber,
        setNumber: set.setNumber,
        moduleKey: resultMatch[3],
      };
    }
  }
  const examMatch = clean.match(/^exam\/(\d+)\/(\d+)\/([a-z]+)$/);
  if (examMatch) {
    const set = getTestSet(examMatch[1], examMatch[2]);
    const mod = MODULES[examMatch[3]];
    if (set && mod) {
      return {
        view: "exam",
        bookNumber: set.bookNumber,
        setNumber: set.setNumber,
        moduleKey: mod.key,
      };
    }
  }
  return { view: "board", mode: state.boardMode };
}

/* ---------- Shared Book Filtering ---------- */

function getFilteredBooks() {
  const books = CAMBRIDGE_BOOKS.slice();
  if (state.sortOrder === "desc") books.reverse();
  return books;
}

function renderSequenceButtonHtml() {
  const ascending = state.sortOrder !== "desc";
  const text = ascending ? "Ascending" : "Descending";
  const label = ascending
    ? "Ascending. Cambridge 4 through 21. Switch to descending."
    : "Descending. Cambridge 21 through 4. Switch to ascending.";
  return `<button
        type="button"
        class="page-btn page-nav-btn sequence-btn"
        data-action="toggle-sequence"
        aria-label="${label}"
      >${text}</button>`;
}

const CAT_BOOKS_PER_PAGE = 7;
const TYPE_BOOKS_PER_PAGE = 3;

function renderPaginationHtml(currentPage, totalPages, target) {
  const pages = [];
  for (let p = 1; p <= totalPages; p++) {
    pages.push(
      `<button
        type="button"
        class="page-btn ${p === currentPage ? "active" : ""}"
        data-action="goto-page"
        data-target="${escapeHtml(target)}"
        data-page="${p}"
        aria-current="${p === currentPage ? "page" : "false"}"
      >${p}</button>`
    );
  }

  return `
    <nav class="pagination-bar" aria-label="Pagination">
      <button
        type="button"
        class="page-btn page-nav-btn"
        data-action="goto-page"
        data-target="${escapeHtml(target)}"
        data-page="${currentPage - 1}"
        ${currentPage <= 1 ? "disabled" : ""}
      >&larr; Prev</button>
      <div class="page-numbers">
        ${pages.join("")}
      </div>
      <button
        type="button"
        class="page-btn page-nav-btn"
        data-action="goto-page"
        data-target="${escapeHtml(target)}"
        data-page="${currentPage + 1}"
        ${currentPage >= totalPages ? "disabled" : ""}
      >Next &rarr;</button>
      ${renderSequenceButtonHtml()}
    </nav>
  `;
}

/* ---------- Mode 1: Show by Catalogue (3-Level Nested Directory) ---------- */

function renderCatalogueTreeHtml() {
  const allBooks = getFilteredBooks();
  const saved = savedAttempts();
  const totalPages = Math.max(1, Math.ceil(allBooks.length / CAT_BOOKS_PER_PAGE));
  const currentPage = Math.min(Math.max(1, state.cataloguePage), totalPages);
  state.cataloguePage = currentPage;
  const start = (currentPage - 1) * CAT_BOOKS_PER_PAGE;
  const books = allBooks.slice(start, start + CAT_BOOKS_PER_PAGE);

  const level1Rows = books
    .map((book) => {
      const bookOpen = state.expandedBooks.has(book.bookNumber);

      // 2nd-level catalogue: Test 1 - Test 4
      let level2Html = "";
      if (bookOpen) {
        const setNodes = book.sets
          .map((set) => {
            const setKey = `${book.bookNumber}-${set.setNumber}`;
            const setOpen = state.expandedSets.has(setKey);
            const setLatest = mostRecentAttempt(saved, {
              bookNumber: book.bookNumber,
              setNumber: set.setNumber,
            });
            const setMeta = setLatest ? attemptMetaHtml({ ...setLatest, band: null }) : "";

            // 3rd-level catalogue: Listening, Reading, Writing, Speaking
            let level3Html = "";
            if (setOpen) {
              const modNodes = MODULE_ORDER.map((mKey) => {
                const mod = MODULES[mKey];
                const modAttempt = latestAttempt(saved, {
                  bookNumber: book.bookNumber,
                  setNumber: set.setNumber,
                  moduleKey: mod.key,
                });
                const modMeta = attemptMetaHtml(modAttempt);
                return `<div class="tree-level3-item" data-mod="${escapeHtml(mod.key)}">
                  <span class="tree-level3-info">
                    <span class="tree-mod-tag" data-mod="${escapeHtml(mod.key)}">${escapeHtml(mod.title)}</span>
                    ${modMeta}
                  </span>
                  <a class="btn btn-primary btn-sm" href="${prepHash(book.bookNumber, set.setNumber, mod.key)}">
                    Start &rarr;
                  </a>
                </div>`;
              }).join("");

              level3Html = `<div class="tree-level3-list" role="group" aria-label="${escapeHtml(set.fullTitle)} modules">
                ${modNodes}
              </div>`;
            }

            return `<div class="tree-level2-node ${setOpen ? "open" : ""}">
              <button
                type="button"
                class="tree-level2-toggle"
                data-action="toggle-tree-set"
                data-book="${book.bookNumber}"
                data-set="${set.setNumber}"
                aria-expanded="${setOpen ? "true" : "false"}"
              >
                <span class="tree-toggle-left">
                  <span class="tree-arrow" aria-hidden="true">${setOpen ? "&#9662;" : "&#9656;"}</span>
                  <span class="tree-level2-title">${escapeHtml(set.title)}</span>
                  ${setMeta}
                </span>
              </button>
              ${level3Html}
            </div>`;
          })
          .join("");

        level2Html = `<div class="tree-level2-list" role="group" aria-label="${escapeHtml(book.title)} test sets">
          ${setNodes}
        </div>`;
      }

      return `<div class="tree-level1-node ${bookOpen ? "open" : ""}">
        <button
          type="button"
          class="tree-level1-toggle"
          data-action="toggle-tree-book"
          data-book="${book.bookNumber}"
          aria-expanded="${bookOpen ? "true" : "false"}"
        >
          <span class="tree-toggle-left">
            <span class="tree-arrow" aria-hidden="true">${bookOpen ? "&#9662;" : "&#9656;"}</span>
            <span class="tree-level1-title">${escapeHtml(book.title)}</span>
          </span>
        </button>
        ${level2Html}
      </div>`;
    })
    .join("");

  return `
    <section class="catalogue-tree-section" aria-label="Show by catalogue">
      <div class="catalogue-tree-list">
        ${level1Rows}
      </div>
      ${renderPaginationHtml(currentPage, totalPages, "catalogue")}
    </section>
  `;
}

/* ---------- Mode 2: Show by Type (4 Type Selectors + Selected List Below) ---------- */

function renderTypeModeHtml() {
  const allBooks = getFilteredBooks();
  const activeMod = MODULES[state.selectedType] || MODULES.listening;
  const saved = savedAttempts();
  const totalPages = Math.max(1, Math.ceil(allBooks.length / TYPE_BOOKS_PER_PAGE));
  const currentPage = Math.min(Math.max(1, state.typePage), totalPages);
  state.typePage = currentPage;
  const start = (currentPage - 1) * TYPE_BOOKS_PER_PAGE;
  const books = allBooks.slice(start, start + TYPE_BOOKS_PER_PAGE);

  // Top bar of 4 Type selectors (Listening, Reading, Writing, Speaking)
  const typeTabsHtml = MODULE_ORDER.map((mKey) => {
    const mod = MODULES[mKey];
    const isActive = mod.key === activeMod.key;
    return `<button
      type="button"
      role="tab"
      aria-selected="${isActive ? "true" : "false"}"
      class="type-selector-card ${isActive ? "active" : ""}"
      data-mod="${escapeHtml(mod.key)}"
      data-action="select-type-tab"
      data-type="${escapeHtml(mod.key)}"
    >
      <span class="type-selector-title">${escapeHtml(mod.title)}</span>
    </button>`;
  }).join("");

  // Selected type's list shown below
  const bookRows = books
    .map((book) => {
      const testLines = book.sets
        .map((set) => {
          const meta = attemptMetaHtml(
            latestAttempt(saved, {
              bookNumber: book.bookNumber,
              setNumber: set.setNumber,
              moduleKey: activeMod.key,
            })
          );
          return `<a
            class="type-below-test-line"
            href="${prepHash(book.bookNumber, set.setNumber, activeMod.key)}"
          >
            <span class="type-below-test-left">
              <strong class="type-below-test-name">${escapeHtml(set.title)}</strong>
              ${meta}
            </span>
            <span class="type-below-start">Start &rarr;</span>
          </a>`;
        })
        .join("");

      return `<article class="type-below-book-row">
        <div class="type-below-book-head">
          <h3>${escapeHtml(book.title)}</h3>
        </div>
        <div class="type-below-tests-lines">
          ${testLines}
        </div>
      </article>`;
    })
    .join("");

  const listBelowHtml = `
    <section class="type-below-panel" data-mod="${escapeHtml(activeMod.key)}" aria-label="${escapeHtml(activeMod.title)} test list">
      <div class="type-below-list">
        ${bookRows}
      </div>
      ${renderPaginationHtml(currentPage, totalPages, "type")}
    </section>
  `;

  return `
    <section class="type-mode-section" aria-label="Show by type">
      <div class="type-selectors-bar" role="tablist" aria-label="Select IELTS test type">
        ${typeTabsHtml}
      </div>
      ${listBelowHtml}
    </section>
  `;
}

function renderActiveBoardModeHtml() {
  return state.boardMode === "type" ? renderTypeModeHtml() : renderCatalogueTreeHtml();
}

function renderBoardView() {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");

  const isCat = state.boardMode === "catalogue";

  root.innerHTML = `
    <div class="container board-page">
      <!-- Two Parallel Modes Bar -->
      <nav class="parallel-modes-bar" role="tablist" aria-label="Browse mode">
        <button
          type="button"
          role="tab"
          aria-selected="${isCat ? "true" : "false"}"
          class="parallel-mode-tab ${isCat ? "active" : ""}"
          data-action="switch-mode"
          data-mode="catalogue"
        >
          <span class="parallel-mode-title">Show by Catalogue</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${!isCat ? "true" : "false"}"
          class="parallel-mode-tab ${!isCat ? "active" : ""}"
          data-action="switch-mode"
          data-mode="type"
        >
          <span class="parallel-mode-title">Show by Type</span>
        </button>
      </nav>

      <div id="board-mode-mount">
        ${renderActiveBoardModeHtml()}
      </div>

      <div class="board-entrances">
        ${renderLibraryEntranceHtml()}
        ${renderAiConfigEntranceHtml()}
        ${renderExerciseLogEntryHtml(loadLogAttempts().length)}
      </div>
    </div>
  `;
}

function boardHash() {
  return state.boardMode === "type" ? `#board/type/${state.selectedType}` : "#board/catalogue";
}

function renderLogView(mode) {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");
  state.logMode = mode === "test" ? "test" : "time";
  root.innerHTML = renderExerciseLogHtml({
    attempts: loadLogAttempts(),
    mode,
    backHash: boardHash(),
  });
}

function renderLogDetailView(attemptId) {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");
  const attempts = loadLogAttempts();
  const attempt = attempts.find((item) => item.id === attemptId) || null;
  const backHash = state.logMode === "test" ? "#log/test" : "#log/time";
  root.innerHTML = renderExerciseLogDetailHtml({ attempt, backHash });
}

/* ---------- Full-Screen Exam Shell (#exam/<book>/<test>/<module>) ---------- */

function initExamState(bookNumber, setNumber, moduleKey, content = null) {
  const mod = MODULES[moduleKey];
  const firstPart = mod.parts[0];
  if (bookNumber > 0) {
    state.expandedBooks.add(bookNumber);
    state.expandedSets.add(`${bookNumber}-${setNumber}`);
  }
  state.exam = {
    bookNumber,
    setNumber,
    moduleKey,
    content,
    passageCache: {},
    partIndex: 1,
    currentQuestion: firstPart.range[0],
    remainingSeconds: mod.durationSeconds,
    paused: false,
    answers: {},
    flagged: new Set(),
  };
}

function getAllQuestionsForModule(mod) {
  const nums = [];
  for (const part of mod.parts) {
    for (let q = part.range[0]; q <= part.range[1]; q++) {
      nums.push({ q, partIndex: part.index });
    }
  }
  return nums;
}

function renderExamWorkspaceHtml() {
  const { moduleKey, partIndex } = state.exam;
  const mod = MODULES[moduleKey];
  const part = mod.parts.find((p) => p.index === partIndex) || mod.parts[0];

  if (moduleKey === "reading") return renderReadingWorkspaceHtml(state.exam, part);
  if (moduleKey === "listening") return renderListeningWorkspaceHtml(state.exam, part);
  if (moduleKey === "writing") return renderWritingWorkspaceHtml(state.exam, part);
  if (moduleKey === "speaking") return renderSpeakingWorkspaceHtml(state.exam, part);
  return "";
}

function currentOpenLibraryKinds() {
  return [...root.querySelectorAll(".library-catalogue[open]")]
    .map((el) => el.dataset.kind)
    .filter(Boolean);
}

function bindLibraryEvents(backHash) {
  root.querySelectorAll("[data-library-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const kind = form.dataset.libraryForm;
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const fd = new FormData(form);
        const setId = String(fd.get("setId") || "").trim();
        const module = String(fd.get("module") || "").trim();
        const title = String(fd.get("title") || "").trim();
        if (kind === "recordings") {
          const file = fd.get("file");
          if (!(file instanceof File) || file.size === 0) {
            throw new Error("Please select an audio file.");
          }
          await uploadLibraryRecording({ setId, module, title, file });
        } else {
          const file = fd.get("file");
          const pasted = String(fd.get("json") || "").trim();
          let rawText = pasted;
          if (file instanceof File && file.size > 0) {
            rawText = await file.text();
          }
          if (!rawText) {
            throw new Error("Please choose a JSON file or paste JSON content.");
          }
          let body;
          try {
            body = JSON.parse(rawText);
          } catch {
            throw new Error("Invalid JSON document.");
          }
          await uploadLibraryDocument(kind, { setId, module, title, body });
        }
        const openKinds = currentOpenLibraryKinds();
        await renderLibraryView({ openKinds, statusMessage: `Saved to ${kind}.` });
      } catch (err) {
        const openKinds = currentOpenLibraryKinds();
        const data = await fetchLibrary().catch(() => null);
        root.innerHTML = renderLibraryHtml({
          backHash,
          data,
          openKinds,
          errorMessage: err && err.message ? err.message : "Upload failed.",
        });
        bindLibraryEvents(backHash);
      }
    });
  });

  root.querySelectorAll('[data-action="delete-library-item"]').forEach((btn) => {
    btn.addEventListener("click", async () => {
      const kind = btn.dataset.kind;
      const id = btn.dataset.id;
      if (!kind || !id) return;
      if (!window.confirm("Delete this item from the resource library?")) return;
      btn.disabled = true;
      const openKinds = currentOpenLibraryKinds();
      try {
        await deleteLibraryItem(kind, id);
        await renderLibraryView({ openKinds, statusMessage: "Item deleted." });
      } catch (err) {
        const data = await fetchLibrary().catch(() => null);
        root.innerHTML = renderLibraryHtml({
          backHash,
          data,
          openKinds,
          errorMessage: err && err.message ? err.message : "Delete failed.",
        });
        bindLibraryEvents(backHash);
      }
    });
  });
}

async function renderLibraryView({ openKinds = null, statusMessage = "", errorMessage = "" } = {}) {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");
  const backHash =
    state.boardMode === "type" ? `#board/type/${state.selectedType}` : "#board/catalogue";
  root.innerHTML = renderLibraryHtml({ backHash, openKinds, statusMessage, errorMessage });
  try {
    const data = await fetchLibrary();
    if (parseRoute(window.location.hash).view !== "library") return;
    root.innerHTML = renderLibraryHtml({ backHash, data, openKinds, statusMessage, errorMessage });
    bindLibraryEvents(backHash);
  } catch (err) {
    if (parseRoute(window.location.hash).view !== "library") return;
    root.innerHTML = renderLibraryHtml({
      backHash,
      openKinds,
      errorMessage: errorMessage || (err && err.message) || "Could not load resource library.",
    });
    bindLibraryEvents(backHash);
  }
}

function renderPrepView(bookNumber, setNumber, moduleKey) {
  stopExamTimer();
  document.body.classList.add("in-exam");
  const set = resolveSet(bookNumber, setNumber);
  const mod = MODULES[moduleKey];
  const startHash = `#exam/${bookNumber}/${setNumber}/${moduleKey}`;
  const backHash = boardHash();
  root.innerHTML = renderPrepHtml({ set, mod, moduleKey, startHash, backHash });
  bindPrep();
}

function renderPaletteHtml() {
  const { moduleKey, partIndex, currentQuestion, answers, flagged } = state.exam;
  const mod = MODULES[moduleKey];

  return mod.parts
    .map((part) => {
      const isPartActive = part.index === partIndex;
      const qBtns = [];
      for (let q = part.range[0]; q <= part.range[1]; q++) {
        const hasAns =
          moduleKey === "writing"
            ? countWords(answers[q] || "") > 0
            : Boolean(String(answers[q] || "").trim());
        const classes = [
          "q-num-btn",
          hasAns ? "answered" : "",
          flagged.has(q) ? "flagged" : "",
          q === currentQuestion ? "current" : "",
        ]
          .filter(Boolean)
          .join(" ");
        qBtns.push(
          `<button type="button" class="${classes}" data-action="goto-question" data-part="${part.index}" data-q="${q}" title="Go to ${moduleKey === "writing" ? `Task ${q}` : `Question ${q}`}">${q}</button>`
        );
      }

      return `
        <div class="palette-part-group ${isPartActive ? "active" : ""}">
          <button type="button" class="part-tab-btn" data-action="goto-part" data-part="${part.index}">
            ${escapeHtml(part.label)}
          </button>
          ${qBtns.join("")}
        </div>
      `;
    })
    .join("");
}

function renderExamView(bookNumber, setNumber, moduleKey, content = null) {
  if (state.exam && state.exam.moduleKey === "listening") captureListeningPlayback(state.exam);
  document.body.classList.add("in-exam");
  state.allowExamLeave = false;
  state.examHash = window.location.hash;
  if (
    !state.exam ||
    state.exam.bookNumber !== bookNumber ||
    state.exam.setNumber !== setNumber ||
    state.exam.moduleKey !== moduleKey
  ) {
    initExamState(bookNumber, setNumber, moduleKey, content);
  }

  const mod = MODULES[moduleKey];
  const part = mod.parts.find((p) => p.index === state.exam.partIndex) || mod.parts[0];
  const timerInfo = formatTimer(state.exam.remainingSeconds);
  const isFlagged = state.exam.flagged.has(state.exam.currentQuestion);

  const moduleOptions = MODULE_ORDER.map(
    (mKey) =>
      `<option value="${mKey}" ${mKey === moduleKey ? "selected" : ""}>${escapeHtml(MODULES[mKey].title)}</option>`
  ).join("");

  const contentPart =
    state.exam.content &&
    Array.isArray(state.exam.content.parts) &&
    state.exam.content.parts.find((item) => item.index === part.index);
  const partInstruction = (contentPart && contentPart.instruction) || part.instruction;

  const backBoardHash =
    state.boardMode === "type" ? `#board/type/${state.selectedType}` : "#board/catalogue";

  if (moduleKey === "reading") {
    const candidateName = `Cambridge ${bookNumber} Test ${setNumber}`;
    root.innerHTML = renderReadingRoomHtml({
      exam: state.exam,
      part,
      parts: mod.parts,
      candidateName,
      backHash: backBoardHash,
    });
    bindExamEvents();
    startExamTimer();
    updateTimerDom();
    return;
  }

  if (moduleKey === "writing") {
    const candidateName = `Cambridge ${bookNumber} Test ${setNumber}`;
    root.innerHTML = renderWritingRoomHtml({
      exam: state.exam,
      part,
      parts: mod.parts,
      candidateName,
      backHash: backBoardHash,
    });
    bindExamEvents();
    startExamTimer();
    updateTimerDom();
    return;
  }

  if (moduleKey === "speaking") {
    const candidateName = `Cambridge ${bookNumber} Test ${setNumber}`;
    root.innerHTML = renderSpeakingRoomHtml({
      exam: state.exam,
      part,
      parts: mod.parts,
      candidateName,
      backHash: backBoardHash,
    });
    bindExamEvents();
    startExamTimer();
    updateTimerDom();
    return;
  }

  if (moduleKey === "listening") {
    const candidateName = `Cambridge ${bookNumber} Test ${setNumber}`;
    root.innerHTML = renderListeningRoomHtml({
      exam: state.exam,
      part,
      parts: mod.parts,
      candidateName,
      backHash: backBoardHash,
    });
    bindExamEvents();
    startExamTimer();
    updateTimerDom();
    return;
  }

  root.innerHTML = `
    <div class="exam-shell" data-scale="${escapeHtml(state.fontScale)}">
      <div class="exam-red-strip" aria-hidden="true"></div>
      <header class="exam-top-bar">
        <div class="exam-top-left">
          <span class="student-pill">Cambridge ${bookNumber} &middot; Test ${setNumber}</span>
          <select id="exam-module-switcher" class="exam-bar-select" aria-label="Switch IELTS module">
            ${moduleOptions}
          </select>
        </div>

        <div class="exam-top-center">
          <button
            type="button"
            id="exam-timer-btn"
            class="timer-pill ${timerInfo.warning ? "warning" : ""}"
            data-action="toggle-timer"
            title="Click to pause or resume practice timer"
          >
            <span class="coarse">${escapeHtml(timerInfo.coarse)}</span>
            <span class="precise">${escapeHtml(timerInfo.precise)}</span>
          </button>
        </div>

        <div class="exam-top-right">
          <button type="button" class="help-btn" data-action="cycle-font" title="Cycle text size">
            Text Size
          </button>
          <button type="button" class="help-btn" data-action="open-help">Help</button>
          <button type="button" class="help-btn" data-action="open-hide-screen">Hide</button>
          <a class="help-btn exit-btn" href="${backBoardHash}">Main Board</a>
        </div>
      </header>

      <div class="part-banner">
        <div>
          <strong>${escapeHtml(part.label)}</strong>
          <span class="part-banner-sub">${escapeHtml(partInstruction)}</span>
        </div>
      </div>

      <div id="exam-workspace-mount" class="exam-workspace-mount">
        ${renderExamWorkspaceHtml()}
      </div>

      <footer class="exam-bottom-bar" aria-label="Question navigation">
        <label class="review-check">
          <input type="checkbox" id="review-flag-checkbox" ${isFlagged ? "checked" : ""}>
          <span>Review</span>
        </label>

        <div id="exam-palette-mount" class="palette-parts">
          ${renderPaletteHtml()}
        </div>

        <div class="nav-arrows">
          <button type="button" class="arrow-btn" data-action="prev-question" aria-label="Previous question">&larr;</button>
          <button type="button" class="arrow-btn" data-action="next-question" aria-label="Next question">&rarr;</button>
        </div>
      </footer>
    </div>
  `;

  bindExamEvents();
  startExamTimer();
}

function refreshListeningFooter() {
  const footer = document.getElementById("gel-footer");
  if (!footer || !state.exam) return;
  const mod = MODULES[state.exam.moduleKey];
  if (!mod) return;
  footer.outerHTML = renderListeningFooterHtml(state.exam, mod.parts);
}

function refreshExamSubtree() {
  if (state.exam.moduleKey === "listening" && document.getElementById("gel-footer")) {
    refreshListeningFooter();
    document.querySelectorAll(".gel-qnum, .gel-q-gap").forEach((el) => {
      el.classList.toggle("current", Number(el.dataset.qnum) === state.exam.currentQuestion);
    });
    const activeSlot = document.getElementById(`q-slot-${state.exam.currentQuestion}`);
    if (activeSlot) {
      activeSlot.scrollIntoView({ block: "nearest", behavior: "smooth" });
      const field = activeSlot.querySelector("[data-q-input]");
      if (field) field.focus({ preventScroll: true });
    }
    return;
  }
  const wsMount = document.getElementById("exam-workspace-mount");
  const paletteMount = document.getElementById("exam-palette-mount");
  const reviewCheckbox = document.getElementById("review-flag-checkbox");
  const qMount = document.getElementById("reading-questions-mount");
  if (state.exam.moduleKey === "reading" && qMount) {
    const activePart = MODULES.reading.parts.find((p) => p.index === state.exam.partIndex);
    qMount.innerHTML = renderReadingQuestionsHtml(state.exam, activePart);
    refreshListeningFooter();
  } else if (wsMount) {
    wsMount.innerHTML = renderExamWorkspaceHtml();
  }
  if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
  if (reviewCheckbox) {
    reviewCheckbox.checked = state.exam.flagged.has(state.exam.currentQuestion);
  }
  bindWorkspaceInputs();
  const activeSlot = document.getElementById(`q-slot-${state.exam.currentQuestion}`);
  if (activeSlot) {
    activeSlot.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (state.exam.moduleKey === "listening") {
      const field = activeSlot.querySelector("[data-q-input]");
      if (field) field.focus({ preventScroll: true });
    }
  }
}

function bindWorkspaceInputs() {
  document.querySelectorAll("[data-q-input]").forEach((input) => {
    input.addEventListener("focus", () => {
      const q = Number(input.dataset.qInput);
      state.exam.currentQuestion = q;
      document.querySelectorAll(".question-slot").forEach((el) => {
        el.classList.toggle("active", Number(el.dataset.q) === q);
      });
      document.querySelectorAll(".gel-qnum, .gel-q-gap").forEach((el) => {
        el.classList.toggle("current", Number(el.dataset.qnum) === q);
      });
      refreshListeningFooter();
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
      const reviewCheckbox = document.getElementById("review-flag-checkbox");
      if (reviewCheckbox) reviewCheckbox.checked = state.exam.flagged.has(q);
    });

    const syncAnswer = () => {
      const q = Number(input.dataset.qInput);
      if (input.type === "radio" && !input.checked) return;
      state.exam.answers[q] = input.value;
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
      refreshListeningFooter();
    };
    input.addEventListener("input", syncAnswer);
    // Text fields already sync on input. A change listener also fires on blur,
    // which replaces the palette under the pointer and swallows the click.
    if (input.type === "radio" || input.tagName === "SELECT") {
      input.addEventListener("change", syncAnswer);
    }
  });

  document.querySelectorAll("[data-multi-questions]").forEach((groupEl) => {
    const nums = String(groupEl.dataset.multiQuestions || "")
      .split(",")
      .map(Number)
      .filter((n) => Number.isFinite(n));
    const maxSelect = Number(groupEl.dataset.multiMax) || nums.length;
    const boxes = Array.from(groupEl.querySelectorAll('input[type="checkbox"][data-multi-input]'));

    const enforceLimit = () => {
      const checkedCount = boxes.filter((b) => b.checked).length;
      const reached = checkedCount >= maxSelect;
      boxes.forEach((b) => {
        b.disabled = !b.checked && reached;
        const label = b.closest(".gel-choice");
        if (label) label.classList.toggle("is-disabled", b.disabled);
      });
    };

    enforceLimit();

    boxes.forEach((box) => {
      box.addEventListener("focus", () => {
        if (!nums.length) return;
        const q = nums[0];
        state.exam.currentQuestion = q;
        document.querySelectorAll(".gel-qnum, .gel-q-gap").forEach((el) => {
          el.classList.toggle("current", Number(el.dataset.qnum) === q);
        });
        refreshListeningFooter();
      });

      box.addEventListener("change", () => {
        const checked = boxes.filter((b) => b.checked);
        if (checked.length > maxSelect) {
          box.checked = false;
        }
        const selected = boxes.filter((b) => b.checked).map((b) => b.value);
        nums.forEach((n, idx) => {
          state.exam.answers[n] = selected[idx] || "";
        });
        enforceLimit();
        const paletteMount = document.getElementById("exam-palette-mount");
        if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
        refreshListeningFooter();
      });
    });
  });

  document.querySelectorAll("[data-review-q]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const q = Number(cb.dataset.reviewQ);
      if (cb.checked) {
        state.exam.flagged.add(q);
      } else {
        state.exam.flagged.delete(q);
      }
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
      const bottomCheckbox = document.getElementById("review-flag-checkbox");
      if (bottomCheckbox && q === state.exam.currentQuestion) bottomCheckbox.checked = cb.checked;
    });
  });

  if (state.exam.moduleKey === "reading") {
    bindReadingInteractions({
      onPassageChange: (html) => {
        state.exam.passageCache[state.exam.partIndex] = html;
      },
    });
  }

  if (state.exam.moduleKey === "listening") bindListeningPlayer(state.exam);
  if (state.exam.moduleKey === "reading" || state.exam.moduleKey === "writing") {
    bindSplit(state.exam.moduleKey);
  }
  if (state.exam.moduleKey === "writing") {
    bindWritingEditor(state.exam, () => {
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
      refreshListeningFooter();
    });
  }
  if (state.exam.moduleKey === "speaking") bindSpeakingRoom();
}

function bindExamEvents() {
  const modSelect = document.getElementById("exam-module-switcher");
  if (modSelect) {
    modSelect.addEventListener("change", (e) => {
      const { bookNumber, setNumber } = state.exam;
      window.location.hash = prepHash(bookNumber, setNumber, e.target.value);
    });
  }

  const reviewCheckbox = document.getElementById("review-flag-checkbox");
  if (reviewCheckbox) {
    reviewCheckbox.addEventListener("change", (e) => {
      const q = state.exam.currentQuestion;
      if (e.target.checked) {
        state.exam.flagged.add(q);
      } else {
        state.exam.flagged.delete(q);
      }
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
      const cardCheckbox = document.querySelector(`[data-review-q="${q}"]`);
      if (cardCheckbox) cardCheckbox.checked = e.target.checked;
    });
  }

  bindWorkspaceInputs();
}

/* ---------- Global Delegated Actions & Router ---------- */

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;

  if (action === "switch-mode") {
    const mode = btn.dataset.mode === "type" ? "type" : "catalogue";
    state.boardMode = mode;
    const targetHash =
      mode === "type" ? `#board/type/${state.selectedType}` : "#board/catalogue";
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      renderBoardView();
    }
    return;
  }

  if (action === "toggle-tree-book") {
    const bookNum = Number(btn.dataset.book);
    if (state.expandedBooks.has(bookNum)) {
      state.expandedBooks.delete(bookNum);
    } else {
      state.expandedBooks.add(bookNum);
    }
    const modeMount = document.getElementById("board-mode-mount");
    if (modeMount) modeMount.innerHTML = renderCatalogueTreeHtml();
    return;
  }

  if (action === "toggle-tree-set") {
    const bookNum = Number(btn.dataset.book);
    const setNum = Number(btn.dataset.set);
    const key = `${bookNum}-${setNum}`;
    if (state.expandedSets.has(key)) {
      state.expandedSets.delete(key);
    } else {
      state.expandedSets.add(key);
    }
    const modeMount = document.getElementById("board-mode-mount");
    if (modeMount) modeMount.innerHTML = renderCatalogueTreeHtml();
    return;
  }

  if (action === "collapse-all-tree") {
    state.expandedBooks.clear();
    state.expandedSets.clear();
    const modeMount = document.getElementById("board-mode-mount");
    if (modeMount) modeMount.innerHTML = renderCatalogueTreeHtml();
    return;
  }

  if (action === "select-type-tab") {
    const tKey = btn.dataset.type;
    if (MODULES[tKey]) {
      state.selectedType = tKey;
      state.typePage = 1;
      const targetHash = `#board/type/${tKey}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      } else {
        const modeMount = document.getElementById("board-mode-mount");
        if (modeMount) modeMount.innerHTML = renderTypeModeHtml();
      }
    }
    return;
  }

  if (action === "goto-page") {
    const page = Number(btn.dataset.page);
    const target = btn.dataset.target;
    if (!Number.isFinite(page) || page < 1) return;
    if (target === "type") {
      state.typePage = page;
    } else {
      state.cataloguePage = page;
    }
    const modeMount = document.getElementById("board-mode-mount");
    if (modeMount) {
      modeMount.innerHTML = renderActiveBoardModeHtml();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    return;
  }

  if (action === "toggle-sequence") {
    rememberSequence(state.sortOrder === "desc" ? "asc" : "desc");
    state.cataloguePage = 1;
    state.typePage = 1;
    const modeMount = document.getElementById("board-mode-mount");
    if (modeMount) {
      modeMount.innerHTML = renderActiveBoardModeHtml();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    return;
  }

  if (action === "reset-filters") {
    state.searchQuery = "";
    state.rangeFilter = "all";
    renderBoardView();
    return;
  }

  if (action === "open-help") {
    helpModal.hidden = false;
    return;
  }

  if (action === "retry-writing-score") {
    const route = parseRoute(window.location.hash);
    if (route.view === "result" && route.moduleKey === "writing") {
      if (state.lastWritingSubmission) state.lastWritingSubmission.result = null;
      renderScoreResult(route.bookNumber, route.setNumber, "writing", { forceRetry: true });
    }
    return;
  }

  if (action === "delete-log-attempt") {
    const attemptId = btn.dataset.attemptId || "";
    const label = btn.dataset.attemptLabel || "this log entry";
    if (
      attemptId &&
      window.confirm(
        `Delete this log entry (${label})? This will also remove its finish record from the main test board and cannot be undone.`
      )
    ) {
      const { removed } = deleteAttempt(attemptId);
      if (removed) {
        try {
          forgetFinish(globalThis.localStorage, removed);
        } catch {
          /* Ignore storage errors when clearing board finish record. */
        }
      }
      const backLogHash = state.logMode === "test" ? "#log/test" : "#log/time";
      if (parseRoute(window.location.hash).view === "log-detail") {
        window.location.hash = backLogHash;
      } else {
        renderLogView(state.logMode || "time");
      }
    }
    return;
  }

  if (action === "finish-test") {
    const exam = state.exam;
    const markable = exam && (exam.moduleKey === "listening" || exam.moduleKey === "reading");
    const scorableWriting = exam && exam.moduleKey === "writing";
    const timeNote =
      exam && Number(exam.remainingSeconds) > 0
        ? `You still have ${formatTimer(exam.remainingSeconds).precise}. `
        : "";
    const message = markable
      ? `${timeNote}You have selected to end this test. Your answers will be marked. Click OK to finish, or Cancel to return to the questions.`
      : scorableWriting
        ? `${timeNote}You have selected to end this test. Your answers will be sent to the connected AI agent for an IELTS band and general comment. Click OK to finish, or Cancel to return to the editor.`
        : `${timeNote}You have selected to end this test. Click OK to finish, or Cancel to return to the questions.`;
    const back = btn.dataset.href || "#board/catalogue";
    if (window.confirm(message)) {
      state.allowExamLeave = true;
      const marked = markable ? scorePaper(exam.moduleKey, exam.answers, collectAnswerKey(exam.content)) : null;
      if (exam) {
        const finishedAt = new Date().toISOString();
        const savedLog = saveAttempt(buildAttempt(state.exam, finishedAt, marked));
        const logAttemptId = savedLog.length ? savedLog[savedLog.length - 1].id : "";
        if (scorableWriting) {
          state.lastWritingSubmission = captureWritingSubmission(
            exam,
            finishedAt,
            logAttemptId
          );
        }
        try {
          rememberFinish(globalThis.localStorage, {
            bookNumber: exam.bookNumber,
            setNumber: exam.setNumber,
            moduleKey: exam.moduleKey,
            finishedAt,
            band: marked && marked.marked ? marked.band : null,
          });
        } catch {
          /* The finish still leaves the room when storage is unavailable. */
        }
      }
      const target = markable || scorableWriting
        ? `#result/${exam.bookNumber}/${exam.setNumber}/${exam.moduleKey}`
        : back;
      if (markable || scorableWriting) stopExamTimer();
      if (window.location.hash !== target) {
        window.location.hash = target;
      } else {
        renderRoute();
      }
    }
    return;
  }

  if (action === "toggle-script") {
    const panel = document.getElementById("gel-script");
    if (panel) panel.hidden = !panel.hidden;
    return;
  }

  if (action === "toggle-part-menu") {
    const menu = document.getElementById("gel-part-menu");
    if (menu) menu.hidden = !menu.hidden;
    return;
  }

  if (action === "close-help") {
    helpModal.hidden = true;
    return;
  }

  if (action === "open-hide-screen") {
    if (state.exam) {
      state.exam.wasPausedBeforeHide = state.exam.paused;
      state.exam.paused = true;
      updateTimerDom();
    }
    hideScreenModal.hidden = false;
    return;
  }

  if (action === "close-hide-screen") {
    hideScreenModal.hidden = true;
    if (state.exam && !state.exam.wasPausedBeforeHide) {
      state.exam.paused = false;
      updateTimerDom();
    }
    return;
  }

  if (!state.exam) return;

  if (action === "toggle-timer") {
    state.exam.paused = !state.exam.paused;
    updateTimerDom();
    return;
  }

  if (action === "cycle-font") {
    const scales = ["md", "lg", "xl"];
    const nextIdx = (scales.indexOf(state.fontScale) + 1) % scales.length;
    state.fontScale = scales[nextIdx];
    const shell = document.querySelector(".exam-shell");
    if (shell) shell.dataset.scale = state.fontScale;
    return;
  }

  if (action === "goto-part") {
    if (state.exam.moduleKey === "writing") syncActiveWritingAnswer(state.exam);
    const pIdx = Number(btn.dataset.part);
    const mod = MODULES[state.exam.moduleKey];
    const part = mod.parts.find((p) => p.index === pIdx);
    if (part) {
      state.exam.partIndex = part.index;
      state.exam.currentQuestion = part.range[0];
      renderExamView(state.exam.bookNumber, state.exam.setNumber, state.exam.moduleKey);
    }
    return;
  }

  if (action === "goto-question") {
    const pIdx = Number(btn.dataset.part);
    const q = Number(btn.dataset.q);
    const partChanged = state.exam.partIndex !== pIdx;
    state.exam.partIndex = pIdx;
    state.exam.currentQuestion = q;
    if (partChanged) {
      renderExamView(state.exam.bookNumber, state.exam.setNumber, state.exam.moduleKey);
    } else {
      refreshExamSubtree();
    }
    return;
  }

  if (action === "prev-question" || action === "next-question") {
    const mod = MODULES[state.exam.moduleKey];
    const all = getAllQuestionsForModule(mod);
    const idx = all.findIndex((item) => item.q === state.exam.currentQuestion);
    const nextItem =
      action === "prev-question"
        ? all[Math.max(0, idx - 1)]
        : all[Math.min(all.length - 1, idx + 1)];
    if (nextItem) {
      const partChanged = state.exam.partIndex !== nextItem.partIndex;
      state.exam.partIndex = nextItem.partIndex;
      state.exam.currentQuestion = nextItem.q;
      if (partChanged) {
        renderExamView(state.exam.bookNumber, state.exam.setNumber, state.exam.moduleKey);
      } else {
        refreshExamSubtree();
      }
    }
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!helpModal.hidden) helpModal.hidden = true;
    if (!hideScreenModal.hidden) {
      hideScreenModal.hidden = true;
      if (state.exam && !state.exam.wasPausedBeforeHide) {
        state.exam.paused = false;
        updateTimerDom();
      }
    }
  }
});

function syncActiveWritingAnswer(exam) {
  if (!exam) return;
  const writingArea = document.getElementById("writing-response-input");
  if (writingArea) {
    const activePart = Number(writingArea.dataset.writingPart);
    if (Number.isInteger(activePart)) {
      exam.answers[activePart] = writingArea.value;
    }
  }
}

function captureWritingSubmission(exam, finishedAt, logAttemptId = "") {
  syncActiveWritingAnswer(exam);
  const contentTasks = exam.content && Array.isArray(exam.content.tasks) ? exam.content.tasks : [];
  return {
    bookNumber: exam.bookNumber,
    setNumber: exam.setNumber,
    paperTitle: (resolveSet(exam.bookNumber, exam.setNumber) || {}).fullTitle || "",
    finishedAt,
    logAttemptId,
    result: null,
    tasks: MODULES.writing.parts.map((part) => {
      const t =
        contentTasks.find((item) => item && Number(item.index) === part.index) ||
        contentTasks[part.index - 1] ||
        null;
      const text = String(exam.answers[part.index] || "");
      return {
        index: part.index,
        label: part.label,
        minWords: (t && t.minWords) || part.minWords,
        prompt: (t && t.prompt) || part.instruction,
        imageAlt: (t && t.imageAlt) || "",
        text,
        wordCount: countWords(text),
      };
    }),
  };
}

function openMarkedResult() {
  const exam = state.exam;
  if (!exam) return;
  state.allowExamLeave = true;
  const markable = exam.moduleKey === "listening" || exam.moduleKey === "reading";
  const scorableWriting = exam.moduleKey === "writing";
  if (!markable && !scorableWriting) return;
  const finishedAt = new Date().toISOString();
  const marked = markable ? scorePaper(exam.moduleKey, exam.answers, collectAnswerKey(exam.content)) : null;
  const savedLog = saveAttempt(buildAttempt(exam, finishedAt, marked));
  const logAttemptId = savedLog.length ? savedLog[savedLog.length - 1].id : "";
  if (scorableWriting) {
    state.lastWritingSubmission = captureWritingSubmission(
      exam,
      finishedAt,
      logAttemptId
    );
  }
  try {
    rememberFinish(globalThis.localStorage, {
      bookNumber: exam.bookNumber,
      setNumber: exam.setNumber,
      moduleKey: exam.moduleKey,
      finishedAt,
      band: marked && marked.marked ? marked.band : null,
    });
  } catch {
    /* The result still opens when storage is unavailable. */
  }
  const target = `#result/${exam.bookNumber}/${exam.setNumber}/${exam.moduleKey}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  } else {
    renderRoute();
  }
}

function readSettingsFormState() {
  const form = document.getElementById("ai-config-form");
  if (!form) return state.aiConfig || { hasApiKey: false, maskedApiKey: "", baseUrl: "", retryPolicy: "default", models: [], activeModelId: "" };
  const apiKeyInput = form.querySelector('[name="apiKey"]');
  const baseUrlInput = form.querySelector('[name="baseUrl"]');
  const retrySelect = form.querySelector('[name="retryPolicy"]');
  const rows = [...form.querySelectorAll(".ai-model-row")];
  const models = [];
  let activeModelId = "";
  for (const row of rows) {
    const id = String(row.querySelector('[name="modelId"]')?.value || "").trim();
    const label = String(row.querySelector('[name="modelLabel"]')?.value || "").trim();
    const radio = row.querySelector('[name="activeModel"]');
    if (id) {
      models.push({ id, label: label || id });
      if (radio && radio.checked) activeModelId = id;
    }
  }
  if (!activeModelId && models.length > 0) activeModelId = models[0].id;
  const rawPending = apiKeyInput ? apiKeyInput.value.trim() : "";
  const pendingApiKey = rawPending && !rawPending.includes("•") ? rawPending : "";
  return {
    ...(state.aiConfig || {}),
    pendingApiKey,
    baseUrl: baseUrlInput ? baseUrlInput.value.trim() : "",
    retryPolicy: retrySelect ? retrySelect.value : "default",
    models,
    activeModelId,
  };
}

function isValidHttpUrlOrEmpty(value) {
  const text = String(value || "").trim();
  if (!text) return true;
  try {
    const parsed = new URL(text);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function bindClearKeyButton(backHash) {
  const form = document.getElementById("ai-config-form");
  const clearBtn = form ? form.querySelector('[data-action="ai-clear-key"]') : null;
  if (!clearBtn) return;
  clearBtn.addEventListener("click", async () => {
    const draft = readSettingsFormState();
    clearBtn.disabled = true;
    try {
      const saved = await saveAiConfig({
        clearApiKey: true,
        baseUrl: draft.baseUrl,
        retryPolicy: draft.retryPolicy,
        models: draft.models,
        activeModelId: draft.activeModelId,
      });
      state.aiConfig = { ...saved, pendingApiKey: "" };
      root.innerHTML = renderAiConfigHtml({
        backHash,
        config: state.aiConfig,
        statusMessage: "Saved API key cleared.",
      });
      bindSettingsEvents(backHash);
    } catch (err) {
      state.aiConfig = draft;
      root.innerHTML = renderAiConfigHtml({
        backHash,
        config: draft,
        errorMessage: err && err.message ? err.message : "Could not clear API key.",
      });
      bindSettingsEvents(backHash);
    }
  });
}

function bindSettingsEvents(backHash) {
  const form = document.getElementById("ai-config-form");
  if (!form) return;

  const apiKeyInput = document.getElementById("ai-api-key");
  if (apiKeyInput) {
    apiKeyInput.addEventListener("change", async () => {
      const rawKey = apiKeyInput.value.trim();
      if (!rawKey || rawKey.includes("•")) return;
      const draft = readSettingsFormState();
      const statusMount = document.getElementById("ai-key-status-mount");
      if (statusMount) {
        statusMount.innerHTML = `<p class="ai-key-hint">Saving API key securely…</p>`;
      }
      const safeBaseUrl = isValidHttpUrlOrEmpty(draft.baseUrl)
        ? draft.baseUrl
        : (state.aiConfig && state.aiConfig.baseUrl) || "";
      try {
        const saved = await saveAiConfig({
          apiKey: rawKey,
          baseUrl: safeBaseUrl,
          retryPolicy: draft.retryPolicy,
          models: draft.models,
          activeModelId: draft.activeModelId,
        });
        state.aiConfig = { ...state.aiConfig, ...saved, pendingApiKey: "" };
        if (apiKeyInput.value.trim() === rawKey) {
          apiKeyInput.value = "";
        }
        apiKeyInput.placeholder = saved.maskedApiKey || "Enter your API key";
        apiKeyInput.classList.toggle("has-saved-key", Boolean(saved.hasApiKey) && !apiKeyInput.value.trim());
        if (statusMount) {
          statusMount.innerHTML = renderApiKeyStatusHtml(saved.hasApiKey);
          bindClearKeyButton(backHash);
        }
      } catch (err) {
        state.aiConfig = { ...draft, pendingApiKey: rawKey };
        if (statusMount) {
          const msg = document.createElement("p");
          msg.className = "ai-key-hint";
          msg.textContent = err && err.message ? err.message : "Could not save API key.";
          statusMount.replaceChildren(msg);
        }
      }
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const draft = readSettingsFormState();
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const saved = await saveAiConfig({
        apiKey: draft.pendingApiKey || undefined,
        baseUrl: draft.baseUrl,
        retryPolicy: draft.retryPolicy,
        models: draft.models,
        activeModelId: draft.activeModelId,
      });
      state.aiConfig = { ...saved, pendingApiKey: "" };
      root.innerHTML = renderAiConfigHtml({
        backHash,
        config: state.aiConfig,
        statusMessage: "AI Scoring Config saved.",
      });
      bindSettingsEvents(backHash);
    } catch (err) {
      state.aiConfig = draft;
      root.innerHTML = renderAiConfigHtml({
        backHash,
        config: draft,
        errorMessage: err && err.message ? err.message : "Could not save settings.",
      });
      bindSettingsEvents(backHash);
    }
  });

  bindClearKeyButton(backHash);

  const addBtn = form.querySelector('[data-action="ai-add-model"]');
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      const draft = readSettingsFormState();
      draft.models = [...draft.models, { id: "", label: "" }];
      state.aiConfig = draft;
      root.innerHTML = renderAiConfigHtml({ backHash, config: draft });
      bindSettingsEvents(backHash);
    });
  }

  form.querySelectorAll('[data-action="ai-remove-model"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.index);
      const draft = readSettingsFormState();
      draft.models = draft.models.filter((_, i) => i !== idx);
      if (!draft.models.some((m) => m.id === draft.activeModelId)) {
        draft.activeModelId = (draft.models[0] && draft.models[0].id) || "";
      }
      state.aiConfig = draft;
      root.innerHTML = renderAiConfigHtml({ backHash, config: draft });
      bindSettingsEvents(backHash);
    });
  });

  const restoreBtn = form.querySelector('[data-action="ai-restore-defaults"]');
  if (restoreBtn) {
    restoreBtn.addEventListener("click", async () => {
      const draft = readSettingsFormState();
      restoreBtn.disabled = true;
      try {
        const saved = await saveAiConfig({
          clearApiKey: true,
          baseUrl: "",
          retryPolicy: "default",
          models: [],
          activeModelId: "",
        });
        state.aiConfig = saved;
        root.innerHTML = renderAiConfigHtml({
          backHash,
          config: saved,
          statusMessage: "Restored blank defaults.",
        });
        bindSettingsEvents(backHash);
      } catch (err) {
        root.innerHTML = renderAiConfigHtml({
          backHash,
          config: draft,
          errorMessage: err && err.message ? err.message : "Could not restore defaults.",
        });
        bindSettingsEvents(backHash);
      }
    });
  }

  const fetchBtn = form.querySelector('[data-action="ai-fetch-models"]');
  if (fetchBtn) {
    fetchBtn.addEventListener("click", async () => {
      const draft = readSettingsFormState();
      fetchBtn.disabled = true;
      try {
        const models = await fetchProviderModels({
          apiKey: draft.pendingApiKey || undefined,
          baseUrl: draft.baseUrl,
          retryPolicy: draft.retryPolicy,
        });
        draft.models = models;
        if (!models.some((m) => m.id === draft.activeModelId)) {
          draft.activeModelId = (models[0] && models[0].id) || "";
        }
        state.aiConfig = draft;
        root.innerHTML = renderAiConfigHtml({
          backHash,
          config: draft,
          statusMessage: `Loaded ${models.length} model${models.length === 1 ? "" : "s"} from provider. Click Save settings to keep them.`,
        });
        bindSettingsEvents(backHash);
      } catch (err) {
        root.innerHTML = renderAiConfigHtml({
          backHash,
          config: draft,
          errorMessage: err && err.message ? err.message : "Could not fetch models.",
        });
        bindSettingsEvents(backHash);
      }
    });
  }

  const testBtn = form.querySelector('[data-action="ai-test-connection"]');
  if (testBtn) {
    testBtn.addEventListener("click", async () => {
      const draft = readSettingsFormState();
      const model = draft.activeModelId || (draft.models[0] && draft.models[0].id) || "";
      const resultBox = document.getElementById("ai-test-result");
      testBtn.disabled = true;
      if (resultBox) {
        resultBox.innerHTML = `<div class="message info" role="status">Testing connection${model ? ` with ${escapeHtml(model)}` : ""}…</div>`;
      }
      try {
        const res = await testAiConnection({
          apiKey: draft.pendingApiKey || undefined,
          baseUrl: draft.baseUrl,
          retryPolicy: draft.retryPolicy,
          model,
        });
        if (resultBox) {
          const replyNote = res.reply ? ` Reply: "${escapeHtml(res.reply)}"` : "";
          resultBox.innerHTML = `<div class="message ai-test-ok" role="status">Connected to <strong>${escapeHtml(res.model)}</strong> (${escapeHtml(res.latencyMs)} ms).${replyNote}</div>`;
        }
      } catch (err) {
        if (resultBox) {
          resultBox.innerHTML = `<div class="message error" role="alert">${escapeHtml((err && err.message) || "Connection test failed.")}</div>`;
        }
      } finally {
        testBtn.disabled = false;
      }
    });
  }
}

async function renderSettingsView() {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");
  const backHash = boardHash();
  root.innerHTML = renderAiConfigHtml({ backHash, config: state.aiConfig });
  try {
    const config = await fetchAiConfig();
    if (parseRoute(window.location.hash).view !== "settings") return;
    state.aiConfig = config;
    root.innerHTML = renderAiConfigHtml({ backHash, config });
    bindSettingsEvents(backHash);
  } catch (err) {
    if (parseRoute(window.location.hash).view !== "settings") return;
    root.innerHTML = renderAiConfigHtml({
      backHash,
      config: state.aiConfig,
      errorMessage: err && err.message ? err.message : "Could not load AI config.",
    });
    bindSettingsEvents(backHash);
  }
}

async function renderScoreResult(bookNumber, setNumber, moduleKey, { forceRetry = false } = {}) {
  stopExamTimer();
  document.body.classList.remove("in-exam");
  const set = resolveSet(bookNumber, setNumber);
  const exam = state.exam;
  const same =
    exam &&
    exam.bookNumber === bookNumber &&
    exam.setNumber === setNumber &&
    exam.moduleKey === moduleKey;

  if (moduleKey === "writing") {
    const submission = state.lastWritingSubmission;
    const hasSub =
      submission &&
      submission.bookNumber === bookNumber &&
      submission.setNumber === setNumber;
    const requestHash = window.location.hash;

    if (!hasSub) {
      root.innerHTML = renderResultHtml({
        moduleKey,
        moduleTitle: MODULES[moduleKey].title,
        paperTitle: set ? set.fullTitle : "",
        result: null,
        unavailableMessage: "No writing composition found to score. Open Writing and finish a composition first.",
        showConfigLink: false,
        backHash: "",
        boardHash: boardHash(),
      });
      return;
    }

    const hasAnyText = (submission.tasks || []).some((t) => String(t && t.text ? t.text : "").trim().length > 0);
    if (!hasAnyText) {
      root.innerHTML = renderResultHtml({
        moduleKey,
        moduleTitle: MODULES[moduleKey].title,
        paperTitle: submission.paperTitle || (set ? set.fullTitle : ""),
        result: null,
        unavailableMessage:
          "No writing answer was submitted to score. Write an answer in Part 1 or Part 2 and finish the test to receive an IELTS band and general comment.",
        showConfigLink: false,
        canRetry: false,
        backHash: "",
        boardHash: boardHash(),
      });
      return;
    }

    if (!forceRetry && submission.result && submission.result.marked) {
      root.innerHTML = renderResultHtml({
        moduleKey,
        moduleTitle: MODULES[moduleKey].title,
        paperTitle: submission.paperTitle || (set ? set.fullTitle : ""),
        result: submission.result,
        backHash: "",
        boardHash: boardHash(),
      });
      return;
    }

    const requestSeq = ++state.writingScoreSeq;
    root.innerHTML = renderResultHtml({
      moduleKey,
      moduleTitle: MODULES[moduleKey].title,
      paperTitle: submission.paperTitle || (set ? set.fullTitle : ""),
      loading: true,
      backHash: "",
      boardHash: boardHash(),
    });

    try {
      const result = await scoreWritingComposition({
        paperTitle: submission.paperTitle || (set ? set.fullTitle : ""),
        tasks: submission.tasks,
      });
      if (window.location.hash !== requestHash || state.writingScoreSeq !== requestSeq) return;
      submission.result = result;
      try {
        rememberFinish(globalThis.localStorage, {
          bookNumber,
          setNumber,
          moduleKey,
          finishedAt: submission.finishedAt || new Date().toISOString(),
          band: result && result.marked ? result.band : null,
        });
        if (submission.logAttemptId && result && result.marked) {
          updateAttemptDetails(submission.logAttemptId, {
            band: result.band,
            aiResponse: result,
          });
        }
      } catch {
        /* ignore storage errors */
      }
      root.innerHTML = renderResultHtml({
        moduleKey,
        moduleTitle: MODULES[moduleKey].title,
        paperTitle: submission.paperTitle || (set ? set.fullTitle : ""),
        result,
        backHash: "",
        boardHash: boardHash(),
      });
    } catch (err) {
      if (window.location.hash !== requestHash || state.writingScoreSeq !== requestSeq) return;
      const isConfigIssue = Boolean(err && (err.code === "AI_NOT_CONFIGURED" || err.status === 503));
      const isEmptySub = Boolean(err && err.code === "NO_SUBMISSION");
      root.innerHTML = renderResultHtml({
        moduleKey,
        moduleTitle: MODULES[moduleKey].title,
        paperTitle: submission.paperTitle || (set ? set.fullTitle : ""),
        result: null,
        unavailableMessage:
          (err && err.message) ||
          "Writing scoring is unavailable. Configure your API key, Base URL, and model in AI Scoring Config.",
        showConfigLink: isConfigIssue,
        canRetry: !isConfigIssue && !isEmptySub,
        backHash: "",
        boardHash: boardHash(),
      });
    }
    return;
  }

  const result = same ? scorePaper(moduleKey, exam.answers, collectAnswerKey(exam.content)) : null;
  root.innerHTML = renderResultHtml({
    moduleKey,
    moduleTitle: MODULES[moduleKey].title,
    paperTitle: set ? set.fullTitle : "",
    result,
    backHash: "",
    boardHash: boardHash(),
  });
}

async function renderFixtureResult(moduleKey) {
  const requestHash = window.location.hash;
  stopExamTimer();
  document.body.classList.remove("in-exam");
  state.exam = null;
  let paper = null;
  let title = "Original marking fixture";
  try {
    const res = await fetch("./data/tests/fixtures/marking.json", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      paper = data && data[moduleKey];
      if (data && data.title) title = data.title;
    }
  } catch {
    paper = null;
  }
  if (window.location.hash !== requestHash) return;
  const result = scorePaper(moduleKey, paper && paper.attempt, paper && paper.answerKey);
  root.innerHTML = renderResultHtml({
    moduleKey,
    moduleTitle: MODULES[moduleKey].title,
    paperTitle: title,
    result,
    backHash: "",
    boardHash: boardHash(),
  });
}

async function renderRoute() {
  closeReadingUi();
  closeListeningUi();
  closeSpeakingUi();
  closePrepUi();
  const route = parseRoute(window.location.hash);
  if (route.view === "library") {
    window.scrollTo(0, 0);
    renderLibraryView();
  } else if (route.view === "settings") {
    window.scrollTo(0, 0);
    await renderSettingsView();
  } else if (route.view === "prep") {
    window.scrollTo(0, 0);
    renderPrepView(route.bookNumber, route.setNumber, route.moduleKey);
  } else if (route.view === "log") {
    window.scrollTo(0, 0);
    renderLogView(route.mode);
  } else if (route.view === "log-detail") {
    window.scrollTo(0, 0);
    renderLogDetailView(route.attemptId);
  } else if (route.view === "result") {
    window.scrollTo(0, 0);
    await renderScoreResult(route.bookNumber, route.setNumber, route.moduleKey);
  } else if (route.view === "fixture-result") {
    window.scrollTo(0, 0);
    await renderFixtureResult(route.moduleKey);
  } else if (route.view === "exam") {
    window.scrollTo(0, 0);
    let content = null;
    const set = resolveSet(route.bookNumber, route.setNumber);
    if (set && set.id) {
      content = await loadStoredModuleContent(set.id, route.moduleKey);
    }
    const path = moduleContentPath(set, route.moduleKey);
    if (!content && path && set && set.hasContent) {
      content = await loadModuleContent(path, route.moduleKey);
    }
    renderExamView(route.bookNumber, route.setNumber, route.moduleKey, content);
  } else {
    state.boardMode = route.mode || state.boardMode;
    if (route.typeKey) state.selectedType = route.typeKey;
    renderBoardView();
  }
}

function handleHashChange() {
  if (state.revertingExamHash) {
    state.revertingExamHash = false;
    return;
  }
  if (isExamInProgress() && state.examHash && window.location.hash !== state.examHash) {
    const remaining = formatTimer(state.exam.remainingSeconds).precise;
    const confirmed = window.confirm(
      `You still have ${remaining} in this test. Are you sure you want to quit the exam? Your progress will not be submitted.`
    );
    if (!confirmed) {
      try {
        history.pushState(null, "", state.examHash);
      } catch {
        state.revertingExamHash = true;
        window.location.hash = state.examHash;
      }
      return;
    }
    state.allowExamLeave = true;
  }
  renderRoute();
}

window.addEventListener("beforeunload", (e) => {
  if (isExamInProgress()) {
    e.preventDefault();
    e.returnValue = "";
  }
});

window.addEventListener("hashchange", handleHashChange);
renderRoute();
