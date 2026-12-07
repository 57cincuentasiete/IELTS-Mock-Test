const LIBRARY_KINDS = [
  {
    key: "questions",
    title: "Questions",
    note: "Question papers and prompts.",
    empty: "No questions yet.",
    modules: ["listening", "reading", "writing", "speaking"],
    isAudio: false,
  },
  {
    key: "recordings",
    title: "Recordings",
    note: "Audio for listening practice.",
    empty: "No recordings yet.",
    modules: ["listening", "speaking"],
    isAudio: true,
  },
  {
    key: "answers",
    title: "Answers",
    note: "Answer keys.",
    empty: "No answers yet.",
    modules: ["listening", "reading"],
    isAudio: false,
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

function buildSetIdOptionsHtml() {
  const options = [];
  for (let b = 4; b <= 21; b += 1) {
    for (let t = 1; t <= 4; t += 1) {
      const id = `c${b}-t${t}`;
      options.push(`<option value="${id}">Book ${b} &middot; Test ${t} (${id})</option>`);
    }
  }
  return options.join("");
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUpdatedAt(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(n));
  } catch {
    return "";
  }
}

export async function fetchLibrary(fetchFn = fetch) {
  const res = await fetchFn("./api/library", { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not load library (HTTP ${res.status}).`);
  }
  return {
    questions: Array.isArray(data.questions) ? data.questions : [],
    recordings: Array.isArray(data.recordings) ? data.recordings : [],
    answers: Array.isArray(data.answers) ? data.answers : [],
  };
}

export async function uploadLibraryDocument(kind, { setId, module, title, body }, fetchFn = fetch) {
  const res = await fetchFn(`./api/${encodeURIComponent(kind)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ setId, module, title, body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Upload failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function uploadLibraryRecording({ setId, module, title, file }, fetchFn = fetch) {
  const params = new URLSearchParams({ setId, module, title });
  const contentType = file.type || "audio/mpeg";
  const res = await fetchFn(`./api/recordings?${params.toString()}`, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Recording upload failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function deleteLibraryItem(kind, id, fetchFn = fetch) {
  const res = await fetchFn(`./api/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Delete failed (HTTP ${res.status}).`);
  }
  return true;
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

function renderShelfItemsHtml(kind, items) {
  if (!Array.isArray(items) || items.length === 0) {
    return `<p class="library-empty" role="status">${escapeHtml(kind.empty)}</p>`;
  }

  return `<ul class="library-items">
    ${items
      .map((item) => {
        const stamp = formatUpdatedAt(item.updatedAt);
        const size = kind.isAudio && item.byteSize ? ` &middot; ${escapeHtml(formatBytes(item.byteSize))}` : "";
        const audioEl = kind.isAudio
          ? `<audio class="library-audio" controls preload="none" src="./api/recordings/${encodeURIComponent(item.id)}"></audio>`
          : "";
        return `<li class="library-item" data-item-id="${escapeHtml(item.id)}">
          <div class="library-item-top">
            <div>
              <strong class="library-item-title">${escapeHtml(item.title)}</strong>
              <span class="library-item-meta">${escapeHtml(item.setId)} &middot; ${escapeHtml(item.module)}${size}${stamp ? ` &middot; ${escapeHtml(stamp)}` : ""}</span>
            </div>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              data-action="delete-library-item"
              data-kind="${escapeHtml(kind.key)}"
              data-id="${escapeHtml(item.id)}"
            >Delete</button>
          </div>
          ${audioEl}
        </li>`;
      })
      .join("")}
  </ul>`;
}

function renderUploadFormHtml(kind) {
  const setOptions = buildSetIdOptionsHtml();
  const modOptions = kind.modules
    .map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m.charAt(0).toUpperCase() + m.slice(1))}</option>`)
    .join("");

  const payloadField = kind.isAudio
    ? `<label class="library-field">
        <span>Audio file (MP3, WAV, OGG, M4A, WebM, AAC)</span>
        <input type="file" name="file" accept="audio/*" required>
      </label>`
    : `<label class="library-field">
        <span>JSON file</span>
        <input type="file" name="file" accept=".json,application/json">
      </label>
      <label class="library-field">
        <span>Or paste JSON</span>
        <textarea name="json" rows="4" class="library-json-input" placeholder="{ &quot;parts&quot;: [...] }"></textarea>
      </label>`;

  return `<details class="library-upload">
    <summary>Add ${escapeHtml(kind.title.toLowerCase())}</summary>
    <form class="library-upload-form" data-library-form="${escapeHtml(kind.key)}">
      <div class="library-form-row">
        <label class="library-field">
          <span>Set</span>
          <select name="setId" class="square-select">${setOptions}</select>
        </label>
        <label class="library-field">
          <span>Module</span>
          <select name="module" class="square-select">${modOptions}</select>
        </label>
      </div>
      <label class="library-field">
        <span>Title</span>
        <input type="text" name="title" class="square-input" maxlength="140" required placeholder="e.g. Test 1 ${escapeHtml(kind.title)}">
      </label>
      ${payloadField}
      <div class="library-form-actions">
        <button type="submit" class="btn btn-primary btn-sm">Upload</button>
      </div>
    </form>
  </details>`;
}

export function renderLibraryHtml({
  backHash = "#board/catalogue",
  data = null,
  openKinds = null,
  statusMessage = "",
  errorMessage = "",
} = {}) {
  const store = data || { questions: [], recordings: [], answers: [] };
  const openSet = new Set(Array.isArray(openKinds) ? openKinds : []);
  const feedback = errorMessage
    ? `<div class="message error" role="alert">${escapeHtml(errorMessage)}</div>`
    : statusMessage
      ? `<div class="message info" role="status">${escapeHtml(statusMessage)}</div>`
      : "";

  const shelves = LIBRARY_KINDS.map((kind) => {
    const items = Array.isArray(store[kind.key]) ? store[kind.key] : [];
    const count = items.length;
    const countLabel = `${count} item${count === 1 ? "" : "s"}`;
    const isOpen = openSet.has(kind.key);
    return `<details class="library-shelf library-catalogue" data-kind="${escapeHtml(kind.key)}"${isOpen ? " open" : ""}>
        <summary class="library-catalogue-toggle" aria-labelledby="library-${escapeHtml(kind.key)}-title">
          <span class="library-catalogue-head">
            <span class="library-catalogue-arrow" aria-hidden="true"></span>
            <span class="library-catalogue-titles">
              <h2 id="library-${escapeHtml(kind.key)}-title">${escapeHtml(kind.title)}</h2>
              <span class="library-shelf-note">${escapeHtml(kind.note)}</span>
            </span>
          </span>
          <span class="library-catalogue-count">${escapeHtml(countLabel)}</span>
        </summary>
        <div class="library-catalogue-body">
          ${renderShelfItemsHtml(kind, items)}
          ${renderUploadFormHtml(kind)}
        </div>
      </details>`;
  }).join("");

  return `<div class="container library-page">
      <div class="breadcrumb-bar">
        <a class="btn btn-outline btn-sm" href="${escapeHtml(backHash)}">&larr; Back to Main Test Board</a>
      </div>
      <section class="library-header">
        <h1>Resource library</h1>
        <p class="board-subtitle">Questions, recordings, and answers.</p>
      </section>
      ${feedback}
      <div class="library-shelves">
        ${shelves}
      </div>
    </div>`;
}
