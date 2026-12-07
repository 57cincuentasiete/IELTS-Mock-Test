// Reading room: pink bar, part card, passage on the left, questions on the right.
import { renderListeningFooterHtml } from "./listening.mjs";

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function gelRange(text) {
  return String(text || "").replace(/\s*[–—-]\s*/g, " - ");
}

const WIFI = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 18a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4.2-2.4 1.4 1.4a4 4 0 0 1 5.6 0l1.4-1.4a6 6 0 0 0-8.4 0zM4.9 12.7l1.4 1.4a8 8 0 0 1 11.4 0l1.4-1.4a10 10 0 0 0-14.2 0zM2 9.8l1.4 1.4a12 12 0 0 1 17.2 0L22 9.8A14 14 0 0 0 2 9.8z"/></svg>`;
const BELL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"/></svg>`;
const MENU = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>`;
const PENCIL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;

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

function stripOptionPrefix(option, key) {
  const text = String(option || "").trim();
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${escaped}(?:[.):]?\\s+)(.+)$`);
  const match = text.match(re);
  return match ? match[1].trim() : text;
}

function controlHtml(def, n, value) {
  const type = def ? def.group.type : "gap";

  if (type === "tfng" || type === "yesno") {
    const opts =
      def.group.options ||
      (type === "yesno" ? ["YES", "NO", "NOT GIVEN"] : ["TRUE", "FALSE", "NOT GIVEN"]);
    return `<div class="gel-choices" role="radiogroup" aria-label="Question ${n} choices">${opts
      .map(
        (o) => `<label class="gel-choice">
          <input type="radio" class="answer" name="q-${n}" value="${esc(o)}" data-q-input="${n}" ${value === o ? "checked" : ""}>
          <span class="gel-choice-text">${esc(o)}</span>
        </label>`
      )
      .join("")}</div>`;
  }

  if (type === "mcq") {
    const opts = (def.q && def.q.options) || [];
    return `<div class="gel-choices" role="radiogroup" aria-label="Question ${n} choices">${opts
      .map((o, i) => {
        const letter = String.fromCharCode(65 + i);
        const labelText = stripOptionPrefix(o, letter);
        return `<label class="gel-choice">
          <input type="radio" class="answer" name="q-${n}" value="${letter}" data-q-input="${n}" ${value === letter ? "checked" : ""}>
          <span class="gel-choice-text">${esc(labelText)}</span>
        </label>`;
      })
      .join("")}</div>`;
  }

  if (type === "select") {
    const opts = def.group.options || [];
    const allShort = opts.length > 0 && opts.every((o) => String(o || "").trim().length <= 4);
    const groupClass = allShort ? "gel-choices gel-choices-inline" : "gel-choices";
    return `<div class="${groupClass}" role="radiogroup" aria-label="Question ${n} choices">${opts
      .map((o, i) => {
        const token = String(o || "").trim().split(/\s+/)[0] || "";
        const key = token.replace(/[.):]+$/, "") || String.fromCharCode(65 + i);
        const labelText = stripOptionPrefix(o, key);
        return `<label class="gel-choice">
          <input type="radio" class="answer" name="q-${n}" value="${esc(key)}" data-q-input="${n}" ${value === key ? "checked" : ""}>
          <span class="gel-choice-text">${esc(labelText)}</span>
        </label>`;
      })
      .join("")}</div>`;
  }

  return `<input type="text" class="answer-input" autocomplete="off" data-q-input="${n}" placeholder="${n}" value="${esc(value || "")}" aria-label="Answer for question ${n}">`;
}

function formatInstruction(text) {
  return esc(text || "").replace(
    /\b((?:NO MORE THAN\s+)?(?:ONE|TWO|THREE|FOUR)\s+WORDS?(?:\s+AND\s*\/\s*OR\s+A\s+NUMBER|\s+ONLY)?|A\s+NUMBER\s+ONLY)\b/g,
    "<strong>$1</strong>"
  );
}

function cardHtml(exam, partIndex, n, def) {
  const value = exam.answers[n] === undefined ? "" : exam.answers[n];
  const raw = def && def.q && def.q.text ? String(def.q.text) : "";
  const input = `<input type="text" class="answer-input" autocomplete="off" data-q-input="${n}" placeholder="${n}" value="${esc(value || "")}" aria-label="Answer for question ${n}">`;
  const isGap = !def || def.group.type === "gap";
  const current = n === exam.currentQuestion ? " current" : "";
  const numBadge = `<span class="gel-qnum gel-rq-num${current}" data-qnum="${n}">${n}</span>`;
  let body = "";
  if (isGap && /_{3,}/.test(raw)) {
    body = `<p class="gel-gap-stem gel-gap-inline">${esc(raw).replace(/_{3,}/, input)}</p>`;
  } else if (isGap) {
    body = `${raw ? `<p class="gel-gap-stem">${esc(raw)}</p>` : ""}<div class="gel-gap-field">${input}</div>`;
  } else {
    body = `<p class="gel-rq-stem">${numBadge} <span class="gel-stem-text">${esc(raw)}</span></p>${controlHtml(def, n, value)}`;
  }
  const slotClass = isGap ? `gel-rq gel-q-gap${current}` : "gel-rq";
  return `<article id="q-slot-${n}" class="${slotClass}" data-q="${n}" data-qnum="${n}" data-part="${partIndex}">${body}</article>`;
}

const WORD_LIMIT_COUNTS = { TWO: 2, THREE: 3, FOUR: 4, 2: 2, 3: 3, 4: 4 };

function multiSelectMeta(group, questions) {
  if (!group || (group.type !== "mcq" && group.type !== "select")) return null;
  if (!Array.isArray(questions) || questions.length < 2 || questions.length > 4) return null;
  let limit = Number(group.maxSelect) || 0;
  if (!limit) {
    const instrMatch = String(group.instruction || "").match(/\bChoose\s+(TWO|THREE|FOUR|2|3|4)\b/i);
    if (instrMatch) limit = WORD_LIMIT_COUNTS[instrMatch[1].toUpperCase()] || 0;
  }
  if (!limit) {
    const stemMatch = String(questions[0].text || "").match(/\bWhich\s+(TWO|THREE|FOUR)\b/i);
    if (stemMatch) limit = WORD_LIMIT_COUNTS[stemMatch[1].toUpperCase()] || 0;
  }
  if (!limit || limit !== questions.length) return null;
  const options =
    Array.isArray(group.options) && group.options.length
      ? group.options
      : Array.isArray(questions[0].options)
        ? questions[0].options
        : [];
  if (options.length <= limit) return null;
  const firstText = String(questions[0].text || "")
    .replace(/\s*\((?:\d+(?:st|nd|rd|th)\s+answer|[^)]*in either order)\)\s*$/i, "")
    .trim();
  const isPlaceholderStem = !firstText || /^(?:First|Second|Third|Fourth|Answer)\b/i.test(firstText);
  return { limit, options, stemText: isPlaceholderStem ? "" : firstText };
}

function multiCardHtml(exam, partIndex, questions, meta) {
  const nums = questions.map((q) => q.number);
  const selected = new Set(
    nums.map((n) => (exam.answers[n] === undefined ? "" : String(exam.answers[n]))).filter(Boolean)
  );
  const reached = selected.size >= meta.limit;
  const numAttr = nums.join(",");
  const badges = nums
    .map((n) => {
      const current = n === exam.currentQuestion ? " current" : "";
      return `<span id="q-slot-${n}" class="gel-qnum gel-rq-num${current}" data-qnum="${n}">${n}</span>`;
    })
    .join("");
  const controls = `<div class="gel-choices" role="group" aria-label="Questions ${nums[0]} to ${nums[nums.length - 1]} choices (choose ${meta.limit})" data-multi-questions="${numAttr}" data-multi-max="${meta.limit}">${meta.options
    .map((o, i) => {
      const token = String(o || "").trim().split(/\s+/)[0] || "";
      const key = token.replace(/[.):]+$/, "") || String.fromCharCode(65 + i);
      const labelText = stripOptionPrefix(o, key);
      const checked = selected.has(key);
      const disabled = !checked && reached;
      return `<label class="gel-choice${disabled ? " is-disabled" : ""}">
        <input type="checkbox" class="answer" name="q-${numAttr}" value="${esc(key)}" data-multi-input="${numAttr}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
        <span class="gel-choice-text">${esc(labelText)}</span>
      </label>`;
    })
    .join("")}</div>`;
  return `<article class="gel-rq gel-q-multi" data-q="${nums[0]}" data-part="${partIndex}">
    <p class="gel-rq-stem"><span class="gel-qnum-group">${badges}</span>${meta.stemText ? ` <span class="gel-stem-text">${esc(meta.stemText)}</span>` : ""}</p>
    ${controls}
  </article>`;
}

function renderReadingInlineText(exam, raw) {
  const escaped = esc(raw || "");
  return escaped
    .replace(/\[\[(\d+)\]\]/g, (_, numStr) => {
      const n = Number(numStr);
      const value = exam.answers[n] === undefined ? "" : String(exam.answers[n]);
      const current = n === exam.currentQuestion ? " current" : "";
      const input = `<input type="text" class="answer-input" autocomplete="off" data-q-input="${n}" placeholder="${n}" value="${esc(value)}" aria-label="Answer for question ${n}">`;
      return `<span id="q-slot-${n}" class="gel-q-gap gel-gap-inline${current}" data-q="${n}" data-qnum="${n}">${input}</span>`;
    })
    .replace(/\n/g, "<br>");
}

function renderReadingCellText(exam, raw) {
  const escaped = esc(raw || "");
  const withBlanks = escaped.replace(/\[\[(\d+)\]\]/g, (_, numStr) => {
    const n = Number(numStr);
    const value = exam.answers[n] === undefined ? "" : String(exam.answers[n]);
    const current = n === exam.currentQuestion ? " current" : "";
    const input = `<input type="text" class="answer-input" autocomplete="off" data-q-input="${n}" placeholder="${n}" value="${esc(value)}" aria-label="Answer for question ${n}">`;
    return `<span id="q-slot-${n}" class="gel-q-gap gel-gap-inline${current}" data-q="${n}" data-qnum="${n}">${input}</span>`;
  });
  return withBlanks
    .split(/\n{2,}/)
    .map((para) => `<p class="gel-cell-p">${para.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function readingNotesHtml(exam, group) {
  const notes = group.notes || {};
  const titleCls = notes.titleAlign === "left" ? "gel-notes-title gel-notes-title-left" : "gel-notes-title";
  const title = notes.title ? `<h3 class="${titleCls}">${esc(notes.title)}</h3>` : "";
  const body = (notes.blocks || [])
    .map((blk) => {
      if (!blk) return "";
      if (blk.heading) return `<h4 class="gel-notes-subhead">${esc(blk.heading)}</h4>`;
      if (blk.text) return `<p class="gel-notes-p">${renderReadingInlineText(exam, blk.text)}</p>`;
      if (Array.isArray(blk.bullets)) {
        const items = blk.bullets
          .map((item) => {
            if (item && typeof item === "object") {
              const sub = Array.isArray(item.subbullets)
                ? `<ul class="gel-notes-sublist">${item.subbullets
                    .map((s) => `<li>${renderReadingInlineText(exam, s)}</li>`)
                    .join("")}</ul>`
                : "";
              return `<li>${renderReadingInlineText(exam, item.text || "")}${sub}</li>`;
            }
            return `<li>${renderReadingInlineText(exam, item)}</li>`;
          })
          .join("");
        return `<ul class="gel-notes-list">${items}</ul>`;
      }
      return "";
    })
    .join("");
  const wordBox =
    Array.isArray(notes.wordBox) && notes.wordBox.length
      ? `<div class="gel-word-box" role="list" aria-label="Word list">${notes.wordBox
          .map((entry) => {
            const m = /^([A-Z])\s+(.+)$/.exec(String(entry || "").trim());
            if (m) {
              return `<div class="gel-word-box-item" role="listitem"><strong class="gel-word-box-key">${esc(m[1])}</strong><span>${esc(m[2])}</span></div>`;
            }
            return `<div class="gel-word-box-item" role="listitem"><span>${esc(entry)}</span></div>`;
          })
          .join("")}</div>`
      : "";
  const cardCls = notes.boxed ? "gel-notes-card gel-notes-boxed" : "gel-notes-card";
  return `<div class="${cardCls}">${title}${body}${wordBox}</div>`;
}

function readingTableHtml(exam, group) {
  const tbl = group.table || {};
  const title = tbl.title ? `<h3 class="gel-sheet-title">${esc(tbl.title)}</h3>` : "";
  const thead =
    Array.isArray(tbl.headers) && tbl.headers.length
      ? `<thead><tr>${tbl.headers.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>`
      : "";
  const rows = (tbl.rows || [])
    .map((row) => {
      const cells = (Array.isArray(row) ? row : []).map((cell) => {
        const obj = cell && typeof cell === "object" ? cell : { text: cell };
        const tag = obj.header ? "th" : "td";
        const colspan = obj.colspan > 1 ? ` colspan="${Number(obj.colspan)}"` : "";
        const cls = obj.subheading
          ? ' class="gel-sheet-subhead"'
          : obj.strong
            ? ' class="gel-sheet-strong"'
            : "";
        return `<${tag}${colspan}${cls}>${renderReadingCellText(exam, obj.text)}</${tag}>`;
      });
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");
  const sheetClass = tbl.borderless ? "gel-sheet-table gel-sheet-form" : "gel-sheet-table";
  return `${title}<div class="gel-sheet-wrap"><table class="${sheetClass}">${thead}<tbody>${rows}</tbody></table></div>`;
}

function readingFlowchartHtml(exam, group) {
  const fc = group.flowchart || {};
  const title = fc.title ? `<h3 class="gel-sheet-title">${esc(fc.title)}</h3>` : "";
  const steps = (fc.steps || []).map((step) => {
    const text = step && typeof step === "object" ? step.text : step;
    return `<div class="gel-flow-box">${renderReadingCellText(exam, text)}</div>`;
  });
  const body = steps.join('<div class="gel-flow-arrow" aria-hidden="true">&#8595;</div>');
  return `${title}<div class="gel-flowchart">${body}</div>`;
}

export function renderReadingQuestionsHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((p) => p.index === part.index);
  const defined = new Set();
  const blocks = [];

  for (const group of (cpart && cpart.groups) || []) {
    const groupQs = (group.questions || []).filter(
      (q) => q.number >= part.range[0] && q.number <= part.range[1]
    );
    const nums = groupQs.map((q) => q.number);
    if (!nums.length) continue;
    nums.forEach((n) => defined.add(n));

    const heading = gelRange(group.heading || `Questions ${nums[0]} - ${nums[nums.length - 1]}`);
    const groupFigure = group.figure
      ? `<figure class="listening-figure"><img src="${esc(group.figure)}" alt="${esc(group.figureAlt || "Reading diagram")}"></figure>`
      : "";
    if (group.type === "table" && group.table) {
      blocks.push(`<section class="q-group" data-group-type="table">
        <h4 class="q-group-heading">${esc(heading)}</h4>
        ${group.instruction ? `<p class="q-group-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${groupFigure}
        ${readingTableHtml(exam, group)}
      </section>`);
      continue;
    }
    if (group.type === "flowchart" && group.flowchart) {
      blocks.push(`<section class="q-group" data-group-type="flowchart">
        <h4 class="q-group-heading">${esc(heading)}</h4>
        ${group.instruction ? `<p class="q-group-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${groupFigure}
        ${readingFlowchartHtml(exam, group)}
      </section>`);
      continue;
    }
    if (group.type === "notes" && group.notes) {
      blocks.push(`<section class="q-group" data-group-type="notes">
        <h4 class="q-group-heading">${esc(heading)}</h4>
        ${group.instruction ? `<p class="q-group-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${groupFigure}
        ${readingNotesHtml(exam, group)}
      </section>`);
      continue;
    }
    const multi = multiSelectMeta(group, groupQs);
    if (multi) {
      blocks.push(`<section class="q-group" data-group-type="multi">
        <h4 class="q-group-heading">${esc(heading)}</h4>
        ${group.instruction ? `<p class="q-group-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${groupFigure}
        ${multiCardHtml(exam, part.index, groupQs, multi)}
      </section>`);
      continue;
    }
    const cards = nums
      .map((n) => cardHtml(exam, part.index, n, findQuestionDef(exam.content, part.index, n)))
      .join("");

    blocks.push(`<section class="q-group" data-group-type="${esc(group.type || "gap")}">
      <h4 class="q-group-heading">${esc(heading)}</h4>
      ${group.instruction ? `<p class="q-group-instruction">${formatInstruction(group.instruction)}</p>` : ""}
      ${groupFigure}
      ${cards}
    </section>`);
  }

  const rest = [];
  for (let n = part.range[0]; n <= part.range[1]; n++) {
    if (!defined.has(n)) rest.push(n);
  }
  if (rest.length) {
    const heading =
      rest.length === 1 ? `Question ${rest[0]}` : `Questions ${rest[0]} - ${rest[rest.length - 1]}`;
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
    <div class="exam-workspace split reading-split split-part gel-reading-split">
      <section class="exam-pane reading-text split-left" aria-label="Reading passage">
        <div id="highlightable-content">${passageInner}</div>
      </section>
      <button type="button" class="split-handle" aria-label="Drag to resize the passage and the questions"></button>
      <section class="exam-pane reading-questions split-right" aria-label="Reading questions">
        <div id="reading-questions-mount">${renderReadingQuestionsHtml(exam, part)}</div>
      </section>
    </div>
  `;
}

export function renderReadingRoomHtml({ exam, part, parts, candidateName, backHash }) {
  const menu = (parts || [])
    .map(
      (item) =>
        `<button type="button" class="gel-menu-item ${item.index === part.index ? "current" : ""}" data-action="goto-part" data-part="${item.index}">${esc(item.label)}</button>`
    )
    .join("");
  const instruction = `Read the text below and answer questions ${part.range[0]} - ${part.range[1]}.`;
  return `
    <div class="exam-shell gel-room">
      <header class="gel-top">
        <div class="gel-ident">
          <div class="gel-name">${esc(candidateName)}</div>
          <div id="gel-time" class="gel-time">60 minutes remaining</div>
        </div>
        <div class="gel-tools">
          <button type="button" class="gel-finish" data-action="finish-test" data-href="${esc(backHash)}">Finish test</button>
          <span class="gel-icon-btn" aria-hidden="true">${WIFI}</span>
          <button type="button" class="gel-icon-btn" data-action="open-help" aria-label="Help">${BELL}</button>
          <button type="button" class="gel-icon-btn" data-action="toggle-part-menu" aria-label="Parts">${MENU}</button>
          <button type="button" class="gel-icon-btn" aria-label="Notes">${PENCIL}</button>
          <div id="gel-part-menu" class="gel-menu" hidden>${menu}</div>
        </div>
      </header>
      <div class="gel-reading-body">
        <section class="gel-part-card">
          <h1>${esc(part.label)}</h1>
          <p>${esc(instruction)}</p>
        </section>
        ${renderReadingWorkspaceHtml(exam, part)}
      </div>
      ${renderListeningFooterHtml(exam, parts)}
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
