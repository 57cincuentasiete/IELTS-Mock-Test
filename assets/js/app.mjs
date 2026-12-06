import {
  CAMBRIDGE_BOOKS,
  MODULES,
  MODULE_ORDER,
  getBook,
  getTestSet,
} from "../../data/catalog.mjs";

const root = document.getElementById("main-root");
const hideScreenModal = document.getElementById("hide-screen-modal");
const helpModal = document.getElementById("help-modal");

const state = {
  // Board filters
  searchQuery: "",
  rangeFilter: "all", // "all" | "1-7" | "8-14" | "15-21"
  sortOrder: "asc", // "asc" (1 -> 21) | "desc" (21 -> 1)

  // Active exam state
  exam: null,
  timerInterval: null,
  fontScale: "md", // "md" | "lg" | "xl"
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
    } else {
      stopExamTimer();
    }
  }, 1000);
}

function updateTimerDom() {
  if (!state.exam) return;
  const btn = document.getElementById("exam-timer-btn");
  if (!btn) return;
  const t = formatTimer(state.exam.remainingSeconds);
  const pauseTag = state.exam.paused ? " (Paused)" : "";
  btn.classList.toggle("warning", t.warning);
  btn.innerHTML = `<span class="coarse">${escapeHtml(t.coarse + pauseTag)}</span><span class="precise">${escapeHtml(t.precise + pauseTag)}</span>`;
}

/* ---------- Routing ---------- */

function parseRoute(hash) {
  const clean = (hash || "#board").replace(/^#\/?/, "").trim();
  if (!clean || clean === "board") {
    return { view: "board" };
  }
  const setMatch = clean.match(/^set\/(\d+)\/(\d+)$/);
  if (setMatch) {
    const set = getTestSet(setMatch[1], setMatch[2]);
    if (set) return { view: "set", bookNumber: set.bookNumber, setNumber: set.setNumber };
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
  return { view: "board" };
}

/* ---------- Board View (Cambridge 1 to 21) ---------- */

function getFilteredBooks() {
  const q = state.searchQuery.trim().toLowerCase();
  let list = CAMBRIDGE_BOOKS.filter((book) => {
    if (state.rangeFilter === "1-7" && (book.bookNumber < 1 || book.bookNumber > 7)) return false;
    if (state.rangeFilter === "8-14" && (book.bookNumber < 8 || book.bookNumber > 14)) return false;
    if (state.rangeFilter === "15-21" && (book.bookNumber < 15 || book.bookNumber > 21)) return false;
    if (!q) return true;
    if (
      book.title.toLowerCase().includes(q) ||
      book.shortTitle.toLowerCase().includes(q) ||
      `c${book.bookNumber}`.includes(q) ||
      String(book.bookNumber) === q
    ) {
      return true;
    }
    return book.sets.some((s) => s.fullTitle.toLowerCase().includes(q) || s.id.includes(q));
  });

  if (state.sortOrder === "desc") {
    list = [...list].reverse();
  }
  return list;
}

function renderBooksListHtml() {
  const books = getFilteredBooks();
  if (books.length === 0) {
    return `<div class="message info">No Cambridge IELTS books match your filter. <button type="button" class="btn btn-sm btn-outline" data-action="reset-filters">Reset filters</button></div>`;
  }

  return books
    .map((book) => {
      const setsHtml = book.sets
        .map((set) => {
          const miniBtns = MODULE_ORDER.map((mKey) => {
            const mod = MODULES[mKey];
            return `<a class="module-mini-btn" href="#exam/${book.bookNumber}/${set.setNumber}/${mod.key}">
              <span>${escapeHtml(mod.title)}</span>
              <span class="mod-time">${escapeHtml(mod.shortTime)}</span>
            </a>`;
          }).join("");

          return `<article class="set-card" data-set-id="${escapeHtml(set.id)}">
            <div>
              <div class="set-card-top">
                <h3 class="set-title">${escapeHtml(set.title)}</h3>
                <span class="set-status-dot">${set.hasContent ? "Ready" : "Blank"}</span>
              </div>
              <div class="module-mini-list">
                ${miniBtns}
              </div>
            </div>
            <a class="btn btn-primary btn-sm set-open-btn" href="#set/${book.bookNumber}/${set.setNumber}">
              Open ${escapeHtml(set.title)} &rarr;
            </a>
          </article>`;
        })
        .join("");

      return `<section id="book-${book.bookNumber}" class="book-card" aria-labelledby="book-heading-${book.bookNumber}">
        <div class="book-card-header">
          <div class="book-title-wrap">
            <span class="book-num-badge">BOOK ${book.bookNumber}</span>
            <h2 id="book-heading-${book.bookNumber}">${escapeHtml(book.title)}</h2>
          </div>
          <div class="book-meta">
            <span>4 Test Sets (Tests 1–4)</span>
            <span class="status-badge">Contents Blank &middot; Pending Upload</span>
          </div>
        </div>
        <div class="sets-grid">
          ${setsHtml}
        </div>
      </section>`;
    })
    .join("");
}

function renderBoardView() {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");

  const jumpPills = CAMBRIDGE_BOOKS.map(
    (b) =>
      `<button type="button" class="jump-pill" data-action="jump-book" data-book="${b.bookNumber}" title="Jump to Cambridge IELTS ${b.bookNumber}">${b.bookNumber}</button>`
  ).join("");

  root.innerHTML = `
    <div class="container board-page">
      <div class="message info" role="status">
        <strong>Computer-Delivered IELTS Test Board:</strong> Select any book from <strong>Cambridge IELTS 1 to 21</strong> (4 test sets each) to preview the exam interface. Test passages, audio, and questions are currently left blank awaiting upload.
      </div>

      <section class="board-hero-card" aria-label="Test directory controls">
        <div class="board-hero-top">
          <div>
            <h1>Cambridge IELTS 1–21 Mock Tests</h1>
            <p class="board-subtitle">Official computer-delivered test layout &middot; Listening, Reading, Writing &amp; Speaking</p>
          </div>
          <div class="board-stats">
            <span class="stat-chip"><strong>21</strong> Books (C1–C21)</span>
            <span class="stat-chip"><strong>84</strong> Full Test Sets</span>
            <span class="stat-chip"><strong>336</strong> Module Sections</span>
          </div>
        </div>

        <div class="board-controls">
          <div class="control-group">
            <label for="book-search-input">Search:</label>
            <input
              id="book-search-input"
              class="square-input search-input"
              type="search"
              placeholder="e.g. Cambridge 18 or c18-t2"
              value="${escapeHtml(state.searchQuery)}"
            >
            <label for="book-range-select">Books:</label>
            <select id="book-range-select" class="square-select">
              <option value="all" ${state.rangeFilter === "all" ? "selected" : ""}>All Books (1–21)</option>
              <option value="1-7" ${state.rangeFilter === "1-7" ? "selected" : ""}>Cambridge 1–7</option>
              <option value="8-14" ${state.rangeFilter === "8-14" ? "selected" : ""}>Cambridge 8–14</option>
              <option value="15-21" ${state.rangeFilter === "15-21" ? "selected" : ""}>Cambridge 15–21</option>
            </select>
          </div>
          <div class="control-group">
            <label for="book-sort-select">Order:</label>
            <select id="book-sort-select" class="square-select">
              <option value="asc" ${state.sortOrder === "asc" ? "selected" : ""}>Cambridge 1 &rarr; 21</option>
              <option value="desc" ${state.sortOrder === "desc" ? "selected" : ""}>Cambridge 21 &rarr; 1 (Newest)</option>
            </select>
          </div>
        </div>
      </section>

      <nav class="book-jump-bar" aria-label="Quick jump to Cambridge book">
        <span class="jump-label">Quick Jump:</span>
        ${jumpPills}
      </nav>

      <div id="books-list-container" class="books-list">
        ${renderBooksListHtml()}
      </div>
    </div>
  `;

  const searchInput = document.getElementById("book-search-input");
  const rangeSelect = document.getElementById("book-range-select");
  const sortSelect = document.getElementById("book-sort-select");
  const listContainer = document.getElementById("books-list-container");

  searchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    listContainer.innerHTML = renderBooksListHtml();
  });

  rangeSelect.addEventListener("change", (e) => {
    state.rangeFilter = e.target.value;
    listContainer.innerHTML = renderBooksListHtml();
  });

  sortSelect.addEventListener("change", (e) => {
    state.sortOrder = e.target.value;
    listContainer.innerHTML = renderBooksListHtml();
  });
}

/* ---------- Set Overview View (#set/<book>/<test>) ---------- */

function renderSetOverview(bookNumber, setNumber) {
  stopExamTimer();
  state.exam = null;
  document.body.classList.remove("in-exam");

  const book = getBook(bookNumber);
  const set = getTestSet(bookNumber, setNumber);

  const setSwitcher = book.sets
    .map(
      (s) =>
        `<a class="btn btn-sm ${s.setNumber === setNumber ? "btn-primary" : "btn-outline"}" href="#set/${bookNumber}/${s.setNumber}">Test ${s.setNumber}</a>`
    )
    .join("");

  const moduleCards = MODULE_ORDER.map((mKey) => {
    const mod = MODULES[mKey];
    const partLines = mod.parts.map((p) => `<li>${escapeHtml(p.instruction)}</li>`).join("");
    return `<article class="module-board-card" data-mod="${escapeHtml(mod.key)}">
      <div class="module-board-body">
        <div class="module-board-top">
          <h2>${escapeHtml(mod.title)}</h2>
          <span class="module-duration">${escapeHtml(mod.shortTime)}</span>
        </div>
        <p class="board-subtitle">Status: Blank template (content not uploaded yet)</p>
        <ul class="module-parts-summary">
          ${partLines}
        </ul>
      </div>
      <div class="module-board-footer">
        <span class="status-badge">${mod.parts.length} Parts</span>
        <a class="btn btn-primary" href="#exam/${bookNumber}/${setNumber}/${mod.key}">
          Start ${escapeHtml(mod.title)} &rarr;
        </a>
      </div>
    </article>`;
  }).join("");

  root.innerHTML = `
    <div class="container set-overview-page">
      <div class="breadcrumb-bar">
        <a class="btn btn-outline btn-sm" href="#board">&larr; Back to All Cambridge 1–21 Books</a>
        <span class="status-badge">Set ID: ${escapeHtml(set.id.toUpperCase())}</span>
      </div>

      <section class="set-header-card">
        <h1>${escapeHtml(set.fullTitle)}</h1>
        <p class="board-subtitle">
          Choose a test section below to enter the computer-delivered exam room. Passages, audio files, and questions are currently blank placeholders awaiting upload at <code>${escapeHtml(set.contentPath)}</code>.
        </p>
        <div class="set-switcher-pills" aria-label="Switch test set in ${escapeHtml(book.title)}">
          ${setSwitcher}
        </div>
      </section>

      <div class="modules-board-grid">
        ${moduleCards}
      </div>
    </div>
  `;
}

/* ---------- Full-Screen Exam Shell (#exam/<book>/<test>/<module>) ---------- */

function initExamState(bookNumber, setNumber, moduleKey) {
  const mod = MODULES[moduleKey];
  const firstPart = mod.parts[0];
  state.exam = {
    bookNumber,
    setNumber,
    moduleKey,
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
  const { bookNumber, setNumber, moduleKey, partIndex, currentQuestion, answers } = state.exam;
  const set = getTestSet(bookNumber, setNumber);
  const mod = MODULES[moduleKey];
  const part = mod.parts.find((p) => p.index === partIndex) || mod.parts[0];

  const renderBlankBox = (heading, detail) => `
    <div class="blank-placeholder-box">
      <h3>${escapeHtml(heading)}</h3>
      <p>${escapeHtml(detail)}</p>
      <p>Upload source path: <code>${escapeHtml(set.contentPath)}</code></p>
    </div>
  `;

  if (moduleKey === "reading") {
    const slots = [];
    for (let q = part.range[0]; q <= part.range[1]; q++) {
      const val = answers[q] || "";
      slots.push(`
        <div id="q-slot-${q}" class="question-slot ${q === currentQuestion ? "active" : ""}" data-q="${q}">
          <div class="q-left">
            <span class="q-badge">${q}</span>
            <span class="q-placeholder-label">Question ${q} — blank slot (pending content upload)</span>
          </div>
          <input
            type="text"
            class="answer-input"
            data-q-input="${q}"
            placeholder="Answer ${q}"
            value="${escapeHtml(val)}"
            aria-label="Answer for question ${q}"
          >
        </div>
      `);
    }

    return `
      <div class="exam-workspace split">
        <section class="exam-pane" aria-label="Reading passage">
          <p class="pane-kicker">${escapeHtml(set.fullTitle)} &middot; Reading Passage ${part.index}</p>
          <h2 class="pane-title">Reading Passage ${part.index}</h2>
          ${renderBlankBox(
            "Passage text not uploaded yet",
            `This pane will display Reading Passage ${part.index} for Cambridge IELTS ${bookNumber}, Test ${setNumber} once test content is uploaded.`
          )}
        </section>
        <section class="exam-pane" aria-label="Reading questions">
          <p class="pane-kicker">Questions ${part.range[0]}–${part.range[1]}</p>
          <h2 class="pane-title">Answer Sheet (${part.label})</h2>
          <div class="questions-list">
            ${slots.join("")}
          </div>
        </section>
      </div>
    `;
  }

  if (moduleKey === "writing") {
    const draft = answers[part.index] || "";
    const words = countWords(draft);
    return `
      <div class="exam-workspace split">
        <section class="exam-pane" aria-label="Writing task prompt">
          <p class="pane-kicker">${escapeHtml(set.fullTitle)} &middot; Writing Task ${part.index}</p>
          <h2 class="pane-title">Writing Task ${part.index}</h2>
          ${renderBlankBox(
            `Writing Task ${part.index} prompt not uploaded yet`,
            `Minimum word requirement: ${part.minWords} words. Visual chart/diagram or essay prompt for Cambridge ${bookNumber} Test ${setNumber} will appear here.`
          )}
        </section>
        <section class="exam-pane" aria-label="Writing response editor">
          <div class="writing-editor-wrap">
            <textarea
              id="writing-response-input"
              class="writing-textarea"
              data-writing-part="${part.index}"
              placeholder="Type your Writing Task ${part.index} response here..."
              aria-label="Writing Task ${part.index} response"
            >${escapeHtml(draft)}</textarea>
            <div class="word-count-bar">
              <span id="writing-word-count">Words: ${words}</span>
              <span class="q-placeholder-label">Target: at least ${part.minWords} words</span>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  if (moduleKey === "speaking") {
    return `
      <div class="exam-workspace single">
        <section class="exam-pane" aria-label="Speaking prompt">
          <p class="pane-kicker">${escapeHtml(set.fullTitle)} &middot; Speaking ${part.label}</p>
          <h2 class="pane-title">${escapeHtml(part.instruction)}</h2>
          ${renderBlankBox(
            `Speaking ${part.label} questions not uploaded yet`,
            `Examiner prompts and cue card topics for Cambridge IELTS ${bookNumber}, Test ${setNumber} (${part.label}) will appear here.`
          )}
        </section>
      </div>
    `;
  }

  // Listening
  const listeningSlots = [];
  for (let q = part.range[0]; q <= part.range[1]; q++) {
    const val = answers[q] || "";
    listeningSlots.push(`
      <div id="q-slot-${q}" class="question-slot ${q === currentQuestion ? "active" : ""}" data-q="${q}">
        <div class="q-left">
          <span class="q-badge">${q}</span>
          <span class="q-placeholder-label">Question ${q} — blank slot (pending audio &amp; question upload)</span>
        </div>
        <input
          type="text"
          class="answer-input"
          data-q-input="${q}"
          placeholder="Answer ${q}"
          value="${escapeHtml(val)}"
          aria-label="Answer for question ${q}"
        >
      </div>
    `);
  }

  return `
    <div class="exam-workspace single">
      <section class="exam-pane" aria-label="Listening questions">
        <p class="pane-kicker">${escapeHtml(set.fullTitle)} &middot; Listening ${part.label}</p>
        <h2 class="pane-title">Questions ${part.range[0]}–${part.range[1]}</h2>
        ${renderBlankBox(
          `Listening ${part.label} audio & questions not uploaded yet`,
          `Audio recording and question prompts for Cambridge IELTS ${bookNumber}, Test ${setNumber} (${part.label}) will be loaded here.`
        )}
        <div class="questions-list">
          ${listeningSlots.join("")}
        </div>
      </section>
    </div>
  `;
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
          ${isPartActive ? qBtns.join("") : ""}
        </div>
      `;
    })
    .join("");
}

function renderExamView(bookNumber, setNumber, moduleKey) {
  document.body.classList.add("in-exam");
  if (
    !state.exam ||
    state.exam.bookNumber !== bookNumber ||
    state.exam.setNumber !== setNumber ||
    state.exam.moduleKey !== moduleKey
  ) {
    initExamState(bookNumber, setNumber, moduleKey);
  }

  const mod = MODULES[moduleKey];
  const part = mod.parts.find((p) => p.index === state.exam.partIndex) || mod.parts[0];
  const timerInfo = formatTimer(state.exam.remainingSeconds);
  const isFlagged = state.exam.flagged.has(state.exam.currentQuestion);

  const moduleOptions = MODULE_ORDER.map(
    (mKey) =>
      `<option value="${mKey}" ${mKey === moduleKey ? "selected" : ""}>${escapeHtml(MODULES[mKey].title)}</option>`
  ).join("");

  const audioBar =
    moduleKey === "listening"
      ? `<div class="audio-controls" title="Audio not uploaded yet">
          <span>Audio: Empty</span>
          <div class="seek-track" aria-hidden="true"><div class="seek-fill"></div></div>
          <input type="range" class="volume-slider" min="0" max="100" value="80" aria-label="Volume">
        </div>`
      : "";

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
          ${audioBar}
        </div>

        <div class="exam-top-right">
          <button type="button" class="help-btn" data-action="cycle-font" title="Cycle text size">
            Text Size
          </button>
          <button type="button" class="help-btn" data-action="open-help">Help</button>
          <button type="button" class="help-btn" data-action="open-hide-screen">Hide</button>
          <a class="help-btn exit-btn" href="#set/${bookNumber}/${setNumber}">Set Overview</a>
          <a class="help-btn exit-btn" href="#board">All Tests</a>
        </div>
      </header>

      <div class="part-banner">
        <div>
          <strong>${escapeHtml(part.label)}</strong>
          <span class="part-banner-sub">${escapeHtml(part.instruction)}</span>
        </div>
        <span class="part-banner-sub">Blank Template</span>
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

function refreshExamSubtree() {
  const wsMount = document.getElementById("exam-workspace-mount");
  const paletteMount = document.getElementById("exam-palette-mount");
  const reviewCheckbox = document.getElementById("review-flag-checkbox");
  if (wsMount) wsMount.innerHTML = renderExamWorkspaceHtml();
  if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
  if (reviewCheckbox) {
    reviewCheckbox.checked = state.exam.flagged.has(state.exam.currentQuestion);
  }
  bindWorkspaceInputs();
  const activeSlot = document.getElementById(`q-slot-${state.exam.currentQuestion}`);
  if (activeSlot) {
    activeSlot.scrollIntoView({ block: "nearest", behavior: "smooth" });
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
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
      const reviewCheckbox = document.getElementById("review-flag-checkbox");
      if (reviewCheckbox) reviewCheckbox.checked = state.exam.flagged.has(q);
    });

    input.addEventListener("input", () => {
      const q = Number(input.dataset.qInput);
      state.exam.answers[q] = input.value;
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
    });
  });

  const writingArea = document.getElementById("writing-response-input");
  if (writingArea) {
    writingArea.addEventListener("input", () => {
      const pIdx = Number(writingArea.dataset.writingPart);
      state.exam.answers[pIdx] = writingArea.value;
      const counter = document.getElementById("writing-word-count");
      if (counter) counter.textContent = `Words: ${countWords(writingArea.value)}`;
      const paletteMount = document.getElementById("exam-palette-mount");
      if (paletteMount) paletteMount.innerHTML = renderPaletteHtml();
    });
  }
}

function bindExamEvents() {
  const modSelect = document.getElementById("exam-module-switcher");
  if (modSelect) {
    modSelect.addEventListener("change", (e) => {
      const { bookNumber, setNumber } = state.exam;
      window.location.hash = `#exam/${bookNumber}/${setNumber}/${e.target.value}`;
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
    });
  }

  bindWorkspaceInputs();
}

/* ---------- Global Delegated Actions & Router ---------- */

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;

  if (action === "jump-book") {
    const bookNum = Number(btn.dataset.book);
    if (state.rangeFilter !== "all" || state.searchQuery) {
      state.rangeFilter = "all";
      state.searchQuery = "";
      renderBoardView();
    }
    const target = document.getElementById(`book-${bookNum}`);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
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

function renderRoute() {
  const route = parseRoute(window.location.hash);
  if (route.view === "set") {
    renderSetOverview(route.bookNumber, route.setNumber);
  } else if (route.view === "exam") {
    renderExamView(route.bookNumber, route.setNumber, route.moduleKey);
  } else {
    renderBoardView();
  }
}

window.addEventListener("hashchange", renderRoute);
renderRoute();
