const LIBRARY_KINDS = [
  {
    key: "questions",
    title: "Questions",
    note: "Question papers and prompts.",
    empty: "No questions yet.",
  },
  {
    key: "recordings",
    title: "Recordings",
    note: "Audio for listening practice.",
    empty: "No recordings yet.",
  },
  {
    key: "answers",
    title: "Answers",
    note: "Answer keys.",
    empty: "No answers yet.",
  },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderLibraryEntranceHtml() {
  return `<a class="library-entrance" href="#library">
      <span class="library-entrance-copy">
        <span class="library-entrance-title">Resource library</span>
        <span class="library-entrance-sub">Questions, recordings, and answers</span>
      </span>
      <span class="library-entrance-open">Open</span>
    </a>`;
}

export function renderLibraryHtml({ backHash = "#board/catalogue" } = {}) {
  const shelves = LIBRARY_KINDS.map(
    (kind) => `<section class="library-shelf" data-kind="${escapeHtml(kind.key)}" aria-labelledby="library-${escapeHtml(kind.key)}-title">
        <h2 id="library-${escapeHtml(kind.key)}-title">${escapeHtml(kind.title)}</h2>
        <p class="library-shelf-note">${escapeHtml(kind.note)}</p>
        <p class="library-empty" role="status">${escapeHtml(kind.empty)}</p>
      </section>`
  ).join("");

  return `<div class="container library-page">
      <div class="breadcrumb-bar">
        <a class="btn btn-outline btn-sm" href="${escapeHtml(backHash)}">&larr; Back to Main Test Board</a>
      </div>
      <section class="library-header">
        <h1>Resource library</h1>
        <p class="board-subtitle">Questions, recordings, and answers.</p>
      </section>
      <div class="library-shelves">
        ${shelves}
      </div>
    </div>`;
}
