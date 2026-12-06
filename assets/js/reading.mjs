// Reading module: split passage / accordion-question layout, right-click
// highlighting and draggable sticky notes (modelled on the CD-IELTS reading UI).

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const DASH = "\u2013";

export async function loadReadingContent(path) {
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data && Array.isArray(data.parts) ? data : null;
  } catch {
    return null;
  }
}

function findQuestionDef(content, partIndex, number) {
  const part = content && content.parts && content.parts.find((p) => p.index === partIndex);
  if (!part) return null;
  for (const group of part.groups || []) {
    for (const q of group.questions || []) {
      if (q.number === number) return { group, q };
    }
  }
  return null;
}

function controlHtml(def, n, value) {
  const type = def ? def.group.type : "gap";

  if (type === "tfng" || type === "yesno") {
    const opts =
      def.group.options ||
      (type === "yesno" ? ["YES", "NO", "NOT GIVEN"] : ["TRUE", "FALSE", "NOT GIVEN"]);
    return `<div class="q-options">${opts
      .map(
        (o) => `<label class="q-option">
          <input type="radio" class="answer" name="q-${n}" value="${esc(o)}" data-q-input="${n}" ${value === o ? "checked" : ""}>
          <span>${esc(o)}</span>
        </label>`
      )
      .join("")}</div>`;
  }

  if (type === "mcq") {
    const opts = (def.q && def.q.options) || [];
    return `<div class="q-options">${opts
      .map((o, i) => {
        const letter = String.fromCharCode(65 + i);
        return `<label class="q-option">
          <input type="radio" class="answer" name="q-${n}" value="${letter}" data-q-input="${n}" ${value === letter ? "checked" : ""}>
          <span><strong>${letter}</strong> ${esc(o)}</span>
        </label>`;
      })
      .join("")}</div>`;
  }

  if (type === "select") {
    const opts = def.group.options || [];
    return `<select class="square-select answer-select" data-q-input="${n}" aria-label="Answer for question ${n}">
      <option value="">Select</option>
      ${opts
        .map((o) => {
          const key = String(o).split(/\s+/)[0];
          return `<option value="${esc(key)}" ${value === key ? "selected" : ""}>${esc(o)}</option>`;
        })
        .join("")}
    </select>`;
  }

  return `<input type="text" class="answer-input" autocomplete="off" data-q-input="${n}" placeholder="Answer" value="${esc(value || "")}" aria-label="Answer for question ${n}">`;
}

function cardHtml(exam, partIndex, n, def) {
  const value = exam.answers[n] === undefined ? "" : exam.answers[n];
  const open = n === exam.currentQuestion;
  const flagged = exam.flagged.has(n);
  const text = def && def.q && def.q.text ? esc(def.q.text) : "";
  const preview = !open && value ? `<span class="q-answer-preview">${esc(value)}</span>` : "";

  return `<div id="q-slot-${n}" class="q-card ${open ? "open" : ""} ${value ? "answered" : ""}" data-q="${n}">
    <div class="q-card-header">
      <button type="button" class="q-card-toggle" data-action="goto-question" data-part="${partIndex}" data-q="${n}" aria-expanded="${open ? "true" : "false"}">
        <span class="q-number">${n}</span>
        <span class="q-text">${text}</span>
        ${preview}
      </button>
      <label class="q-review">
        <input type="checkbox" data-review-q="${n}" ${flagged ? "checked" : ""}>
        <span>Review</span>
      </label>
    </div>
    ${open ? `<div class="q-card-body">${controlHtml(def, n, value)}</div>` : ""}
  </div>`;
}

export function renderReadingQuestionsHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((p) => p.index === part.index);
  const defined = new Set();
  const blocks = [];

  for (const group of (cpart && cpart.groups) || []) {
    const nums = (group.questions || [])
      .map((q) => q.number)
      .filter((n) => n >= part.range[0] && n <= part.range[1]);
    if (!nums.length) continue;
    nums.forEach((n) => defined.add(n));

    const heading = group.heading || `Questions ${nums[0]}${DASH}${nums[nums.length - 1]}`;
    const list =
      group.type === "select" && group.options
        ? `<ul class="q-group-list">${group.options.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>`
        : "";
    const cards = nums
      .map((n) => cardHtml(exam, part.index, n, findQuestionDef(exam.content, part.index, n)))
      .join("");

    blocks.push(`<section class="q-group">
      <h4 class="q-group-heading">${esc(heading)}</h4>
      ${group.instruction ? `<p class="q-group-instruction">${esc(group.instruction)}</p>` : ""}
      ${list}
      ${cards}
    </section>`);
  }

  const rest = [];
  for (let n = part.range[0]; n <= part.range[1]; n++) {
    if (!defined.has(n)) rest.push(n);
  }
  if (rest.length) {
    const heading =
      rest.length === 1
        ? `Question ${rest[0]}`
        : `Questions ${rest[0]}${DASH}${rest[rest.length - 1]}`;
    blocks.push(`<section class="q-group">
      <h4 class="q-group-heading">${heading}</h4>
      ${rest.map((n) => cardHtml(exam, part.index, n, null)).join("")}
    </section>`);
  }

  return blocks.join("");
}

export function renderReadingWorkspaceHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((p) => p.index === part.index);
  const cached = exam.passageCache ? exam.passageCache[part.index] : undefined;
  const passageInner =
    cached !== undefined
      ? cached
      : cpart
        ? `<h3 class="passage-title">${esc(cpart.passageTitle || "")}</h3>${cpart.passageHtml || ""}`
        : "";

  return `
    <div class="exam-workspace split reading-split split-part">
      <section class="exam-pane reading-text split-left" aria-label="Reading passage">
        <h2 class="pane-title">Reading Passage ${part.index}</h2>
        <div id="highlightable-content">${passageInner}</div>
      </section>
      <button type="button" class="split-handle" aria-label="Drag to resize the passage and the questions"></button>
      <section class="exam-pane reading-questions split-right" aria-label="Reading questions">
        <h2 class="pane-title">Questions ${part.range[0]}${DASH}${part.range[1]}</h2>
        <div id="reading-questions-mount">${renderReadingQuestionsHtml(exam, part)}</div>
      </section>
    </div>
  `;
}

/* ---------- Highlighting & sticky notes ---------- */

let menuEl = null;
let menuCtx = null;

function wrapRange(range) {
  const root =
    range.commonAncestorContainer.nodeType === 3
      ? range.commonAncestorContainer.parentNode
      : range.commonAncestorContainer;
  const nodes = [];
  if (range.commonAncestorContainer.nodeType === 3) {
    nodes.push(range.commonAncestorContainer);
  } else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (range.intersectsNode(n)) nodes.push(n);
    }
  }
  nodes.forEach((n) => {
    let start = 0;
    let end = n.nodeValue.length;
    if (n === range.startContainer) start = range.startOffset;
    if (n === range.endContainer) end = range.endOffset;
    if (start >= end) return;
    let target = n;
    if (end < n.nodeValue.length) n.splitText(end);
    if (start > 0) target = n.splitText(start);
    const span = document.createElement("span");
    span.className = "highlighted";
    target.parentNode.insertBefore(span, target);
    span.appendChild(target);
  });
}

function unwrap(span) {
  const parent = span.parentNode;
  while (span.firstChild) parent.insertBefore(span.firstChild, span);
  parent.removeChild(span);
}

function createNote(snippet, x, y) {
  const note = document.createElement("div");
  note.className = "note";
  note.innerHTML = `
    <div class="draghandle"><button type="button" class="close" aria-label="Close note">&times;</button></div>
    <div class="edit">
      <div class="highlightText"></div>
      <textarea class="mainText" aria-label="Note text" placeholder="Type your note here"></textarea>
    </div>`;
  note.querySelector(".highlightText").textContent = snippet;
  note.style.left = `${Math.max(8, Math.min(x, window.innerWidth - 220))}px`;
  note.style.top = `${Math.max(8, Math.min(y, window.innerHeight - 160))}px`;
  document.body.appendChild(note);

  note.querySelector(".close").addEventListener("click", () => note.remove());

  const handle = note.querySelector(".draghandle");
  handle.addEventListener("mousedown", (e) => {
    if (e.target.closest(".close")) return;
    e.preventDefault();
    const offX = e.clientX - note.offsetLeft;
    const offY = e.clientY - note.offsetTop;
    const move = (ev) => {
      note.style.left = `${ev.clientX - offX}px`;
      note.style.top = `${ev.clientY - offY}px`;
    };
    const up = () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
  note.querySelector("textarea").focus();
}

function hideMenu() {
  if (menuEl) menuEl.hidden = true;
  menuCtx = null;
}

function ensureMenu() {
  if (menuEl) return menuEl;
  menuEl = document.createElement("div");
  menuEl.id = "reading-context-menu";
  menuEl.className = "context-menu";
  menuEl.hidden = true;
  menuEl.innerHTML = `
    <button type="button" data-ctx="highlight">Highlight</button>
    <button type="button" data-ctx="clear">Clear highlight</button>
    <button type="button" data-ctx="note">Notes</button>`;
  document.body.appendChild(menuEl);

  menuEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ctx]");
    if (!btn || !menuCtx) return;
    const ctx = menuCtx;
    const { range, hlTarget, container, hooks } = ctx;
    const action = btn.dataset.ctx;

    if (action === "highlight" && range) {
      wrapRange(range);
      window.getSelection().removeAllRanges();
      hooks.onPassageChange(container.innerHTML);
    } else if (action === "clear") {
      if (range) {
        container.querySelectorAll(".highlighted").forEach((span) => {
          if (range.intersectsNode(span)) unwrap(span);
        });
      } else if (hlTarget) {
        unwrap(hlTarget);
      }
      container.normalize();
      window.getSelection().removeAllRanges();
      hooks.onPassageChange(container.innerHTML);
    } else if (action === "note") {
      createNote(range ? range.toString().trim() : "", ctx.x, ctx.y);
    }
    hideMenu();
  });

  document.addEventListener("click", (e) => {
    if (menuEl && !menuEl.contains(e.target)) hideMenu();
  });
  document.addEventListener("scroll", hideMenu, true);
  window.addEventListener("hashchange", hideMenu);
  return menuEl;
}

export function bindReadingInteractions(hooks) {
  const container = document.getElementById("highlightable-content");
  if (!container || container.dataset.bound === "1") return;
  container.dataset.bound = "1";

  container.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const sel = window.getSelection();
    let range = null;
    if (
      sel &&
      sel.rangeCount &&
      !sel.isCollapsed &&
      container.contains(sel.anchorNode) &&
      container.contains(sel.focusNode)
    ) {
      range = sel.getRangeAt(0).cloneRange();
    }
    const hlTarget = e.target.closest ? e.target.closest(".highlighted") : null;

    const menu = ensureMenu();
    menuCtx = { range, hlTarget, container, hooks, x: e.clientX, y: e.clientY };
    menu.hidden = false;
    menu.style.left = `${Math.min(e.clientX, window.innerWidth - 170)}px`;
    menu.style.top = `${Math.min(e.clientY, window.innerHeight - 130)}px`;
  });
}

export function closeReadingUi() {
  document.querySelectorAll(".note").forEach((n) => n.remove());
  hideMenu();
}
