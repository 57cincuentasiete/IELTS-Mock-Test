// Listening answer paper: one part at a time, with the answer typed into the question
// (form gaps, radios, and selects), matching the CD-IELTS listening view.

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

const SPEAKER = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3zm11.5 3a3.5 3.5 0 0 0-2-3.15v6.3A3.5 3.5 0 0 0 14.5 12zM12 4.1v2.06a6 6 0 0 1 0 11.68v2.06a8 8 0 0 0 0-15.8z"/></svg>`;
const WIFI = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 18a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4.2-2.4 1.4 1.4a4 4 0 0 1 5.6 0l1.4-1.4a6 6 0 0 0-8.4 0zM4.9 12.7l1.4 1.4a8 8 0 0 1 11.4 0l1.4-1.4a10 10 0 0 0-14.2 0zM2 9.8l1.4 1.4a12 12 0 0 1 17.2 0L22 9.8A14 14 0 0 0 2 9.8z"/></svg>`;
const BELL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"/></svg>`;
const MENU = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>`;
const PENCIL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;

export function renderListeningAudioHtml(exam) {
  const src = exam.content && exam.content.audio ? String(exam.content.audio) : "";
  const has = Boolean(src);
  return `
    <div class="gel-audio">
      <button type="button" id="listening-play" class="gel-icon-btn" aria-label="${has ? "Play audio" : "No recording"}" ${has ? "" : "disabled"}>
        ${SPEAKER}
      </button>
      <span id="listening-audio-note">${has ? "Audio is paused" : "No recording"}</span>
    </div>
  `;
}

function formatInstruction(text) {
  return esc(text || "").replace(
    /\b((?:NO MORE THAN\s+)?(?:ONE|TWO|THREE|FOUR)\s+WORDS?(?:\s+AND\s*\/\s*OR\s+A\s+NUMBER|\s+ONLY)?|A\s+NUMBER\s+ONLY)\b/g,
    "<strong>$1</strong>"
  );
}

function answerValue(exam, n) {
  return exam.answers[n] === undefined ? "" : String(exam.answers[n]);
}

function textInput(exam, n) {
  const value = answerValue(exam, n);
  return `<input type="text" class="answer answer-input" autocomplete="off" data-q-input="${n}" data-answer-id="${n}" placeholder="${n}" value="${esc(value)}" aria-label="Answer for question ${n}">`;
}

function numberBox(exam, n) {
  const current = n === exam.currentQuestion ? " current" : "";
  return `<span class="gel-qnum${current}" data-qnum="${n}">${n}</span>`;
}

function gapLine(exam, n, text) {
  const source = text || `Question ${n}`;
  const current = n === exam.currentQuestion ? " current" : "";
  if (/_{3,}/.test(source)) {
    const html = esc(source).replace(/_{3,}/, textInput(exam, n));
    return `<article id="q-slot-${n}" class="gel-q gel-q-gap${current}" data-q="${n}" data-qnum="${n}">
      <p class="gel-gap-stem gel-gap-inline">${html}</p>
    </article>`;
  }
  return `<article id="q-slot-${n}" class="gel-q gel-q-gap${current}" data-q="${n}" data-qnum="${n}">
    <p class="gel-gap-stem">${esc(source)}</p>
    <div class="gel-gap-field">${textInput(exam, n)}</div>
  </article>`;
}

function optionKey(option, index, mode) {
  if (mode === "plain") return String(option);
  if (mode === "select") {
    const token = String(option || "").trim().split(/\s+/)[0] || "";
    return token.replace(/[.):]+$/, "") || String.fromCharCode(65 + index);
  }
  return String.fromCharCode(65 + index);
}

function stripOptionPrefix(option, key) {
  const text = String(option || "").trim();
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${escaped}(?:[.):]?\\s+)(.+)$`);
  const match = text.match(re);
  return match ? match[1].trim() : text;
}

function choiceBlock(exam, n, text, options, mode) {
  const value = answerValue(exam, n);
  const allShort =
    mode === "select" &&
    options.length > 0 &&
    options.every((opt) => String(opt || "").trim().length <= 4);
  const groupClass = allShort ? "gel-choices gel-choices-inline" : "gel-choices";
  const controls = `<div class="${groupClass}" role="radiogroup" aria-label="Question ${n} choices">${options
    .map((option, index) => {
      const key = optionKey(option, index, mode);
      const labelText = mode === "plain" ? String(option) : stripOptionPrefix(option, key);
      return `<label class="gel-choice">
        <input type="radio" class="answer" name="q-${n}" value="${esc(key)}" data-q-input="${n}" data-question-id="${n}" ${value === key ? "checked" : ""}>
        <span class="gel-choice-text">${esc(labelText)}</span>
      </label>`;
    })
    .join("")}</div>`;
  return `<article id="q-slot-${n}" class="gel-q" data-q="${n}">
    <p class="gel-stem">${numberBox(exam, n)} <span class="gel-stem-text">${esc(text || "")}</span></p>
    ${controls}
  </article>`;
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

function multiChoiceBlock(exam, questions, meta) {
  const nums = questions.map((q) => q.number);
  const selected = new Set(nums.map((n) => answerValue(exam, n)).filter(Boolean));
  const reached = selected.size >= meta.limit;
  const numAttr = nums.join(",");
  const badges = nums
    .map((n) => {
      const current = n === exam.currentQuestion ? " current" : "";
      return `<span id="q-slot-${n}" class="gel-qnum${current}" data-qnum="${n}">${n}</span>`;
    })
    .join("");
  const controls = `<div class="gel-choices" role="group" aria-label="Questions ${nums[0]} to ${nums[nums.length - 1]} choices (choose ${meta.limit})" data-multi-questions="${numAttr}" data-multi-max="${meta.limit}">${meta.options
    .map((option, index) => {
      const key = optionKey(option, index, "select");
      const labelText = stripOptionPrefix(option, key);
      const checked = selected.has(key);
      const disabled = !checked && reached;
      return `<label class="gel-choice${disabled ? " is-disabled" : ""}">
        <input type="checkbox" class="answer" name="q-${numAttr}" value="${esc(key)}" data-multi-input="${numAttr}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
        <span class="gel-choice-text">${esc(labelText)}</span>
      </label>`;
    })
    .join("")}</div>`;
  return `<article class="gel-q gel-q-multi" data-q="${nums[0]}">
    <p class="gel-stem"><span class="gel-qnum-group">${badges}</span>${meta.stemText ? ` <span class="gel-stem-text">${esc(meta.stemText)}</span>` : ""}</p>
    ${controls}
  </article>`;
}

function renderInlineText(exam, raw) {
  const escaped = esc(raw || "");
  return escaped
    .replace(/\[\[(\d+)\]\]/g, (_, numStr) => {
      const n = Number(numStr);
      const current = n === exam.currentQuestion ? " current" : "";
      return `<span id="q-slot-${n}" class="gel-q-gap gel-gap-inline${current}" data-q="${n}" data-qnum="${n}">${textInput(exam, n)}</span>`;
    })
    .replace(/\n/g, "<br>");
}

function renderCellText(exam, raw) {
  const escaped = esc(raw || "");
  const withBlanks = escaped.replace(/\[\[(\d+)\]\]/g, (_, numStr) => {
    const n = Number(numStr);
    const current = n === exam.currentQuestion ? " current" : "";
    return `<span id="q-slot-${n}" class="gel-q-gap gel-gap-inline${current}" data-q="${n}" data-qnum="${n}">${textInput(exam, n)}</span>`;
  });
  return withBlanks
    .split(/\n{2,}/)
    .map((para) => `<p class="gel-cell-p">${para.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function notesBlock(exam, group) {
  const notes = group.notes || {};
  const titleCls = notes.titleAlign === "left" ? "gel-notes-title gel-notes-title-left" : "gel-notes-title";
  const title = notes.title ? `<h3 class="${titleCls}">${esc(notes.title)}</h3>` : "";
  const body = (notes.blocks || [])
    .map((blk) => {
      if (!blk) return "";
      if (blk.heading) return `<h4 class="gel-notes-subhead">${esc(blk.heading)}</h4>`;
      if (blk.text) return `<p class="gel-notes-p">${renderInlineText(exam, blk.text)}</p>`;
      if (Array.isArray(blk.bullets)) {
        const items = blk.bullets
          .map((item) => {
            if (item && typeof item === "object") {
              const sub = Array.isArray(item.subbullets)
                ? `<ul class="gel-notes-sublist">${item.subbullets
                    .map((s) => `<li>${renderInlineText(exam, s)}</li>`)
                    .join("")}</ul>`
                : "";
              return `<li>${renderInlineText(exam, item.text || "")}${sub}</li>`;
            }
            return `<li>${renderInlineText(exam, item)}</li>`;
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
  const cardCls = notes.boxed === false ? "gel-notes-card" : "gel-notes-card gel-notes-boxed";
  return `<div class="${cardCls}">${title}${body}${wordBox}</div>`;
}

function tableBlock(exam, group) {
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
        return `<${tag}${colspan}${cls}>${renderCellText(exam, obj.text)}</${tag}>`;
      });
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");
  const sheetClass = tbl.borderless ? "gel-sheet-table gel-sheet-form" : "gel-sheet-table";
  return `${title}<div class="gel-sheet-wrap"><table class="${sheetClass}">${thead}<tbody>${rows}</tbody></table></div>`;
}

function flowchartBlock(exam, group) {
  const fc = group.flowchart || {};
  const title = fc.title ? `<h3 class="gel-sheet-title">${esc(fc.title)}</h3>` : "";
  const steps = (fc.steps || []).map((step) => {
    if (step && typeof step === "object" && step.number !== undefined && Array.isArray(group.options)) {
      return `<div class="gel-flow-box gel-flow-choice">${choiceBlock(exam, step.number, step.text, group.options, "select")}</div>`;
    }
    const text = step && typeof step === "object" ? step.text : step;
    return `<div class="gel-flow-box">${renderCellText(exam, text)}</div>`;
  });
  const body = steps.join('<div class="gel-flow-arrow" aria-hidden="true">&#8595;</div>');
  return `${title}<div class="gel-flowchart">${body}</div>`;
}

function wrapWithFigure(groupFigure, contentHtml) {
  if (!groupFigure) return contentHtml;
  return `<div class="gel-figure-split">
    <div class="gel-figure-col">${groupFigure}</div>
    <div class="gel-figure-questions">${contentHtml}</div>
  </div>`;
}

function groupBlock(exam, part, group) {
  const questions = (group.questions || []).filter(
    (question) => question.number >= part.range[0] && question.number <= part.range[1]
  );
  if (!questions.length) return { html: "", used: [] };
  const heading = gelRange(
    group.heading || `Questions ${questions[0].number} - ${questions[questions.length - 1].number}`
  );
  const groupFigure = group.figure
    ? `<figure class="listening-figure"><img src="${esc(group.figure)}" alt="${esc(group.figureAlt || "Listening diagram")}"></figure>`
    : "";
  if (group.type === "table" && group.table) {
    return {
      html: `<section class="gel-group" data-group-type="table">
        <h2>${esc(heading)}</h2>
        ${group.instruction ? `<p class="gel-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${wrapWithFigure(groupFigure, tableBlock(exam, group))}
      </section>`,
      used: questions.map((question) => question.number),
    };
  }
  if (group.type === "flowchart" && group.flowchart) {
    return {
      html: `<section class="gel-group" data-group-type="flowchart">
        <h2>${esc(heading)}</h2>
        ${group.instruction ? `<p class="gel-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${wrapWithFigure(groupFigure, flowchartBlock(exam, group))}
      </section>`,
      used: questions.map((question) => question.number),
    };
  }
  if (group.type === "notes" && group.notes) {
    return {
      html: `<section class="gel-group" data-group-type="notes">
        <h2>${esc(heading)}</h2>
        ${group.instruction ? `<p class="gel-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${wrapWithFigure(groupFigure, notesBlock(exam, group))}
      </section>`,
      used: questions.map((question) => question.number),
    };
  }
  const multi = multiSelectMeta(group, questions);
  if (multi) {
    return {
      html: `<section class="gel-group" data-group-type="multi">
        <h2>${esc(heading)}</h2>
        ${group.instruction ? `<p class="gel-instruction">${formatInstruction(group.instruction)}</p>` : ""}
        ${wrapWithFigure(groupFigure, `<div class="gel-grid">${multiChoiceBlock(exam, questions, multi)}</div>`)}
      </section>`,
      used: questions.map((question) => question.number),
    };
  }
  const cards = questions
    .map((question) => {
      if (group.type === "mcq") {
        return choiceBlock(exam, question.number, question.text, question.options || [], "mcq");
      }
      if (group.type === "tfng" || group.type === "yesno") {
        const options =
          group.options ||
          (group.type === "yesno" ? ["YES", "NO", "NOT GIVEN"] : ["TRUE", "FALSE", "NOT GIVEN"]);
        return choiceBlock(exam, question.number, question.text, options, "plain");
      }
      if (group.type === "select") {
        return choiceBlock(exam, question.number, question.text, group.options || [], "select");
      }
      return gapLine(exam, question.number, question.text);
    })
    .join("");
  return {
    html: `<section class="gel-group" data-group-type="${esc(group.type || "gap")}">
      <h2>${esc(heading)}</h2>
      ${group.instruction ? `<p class="gel-instruction">${formatInstruction(group.instruction)}</p>` : ""}
      ${wrapWithFigure(groupFigure, `<div class="gel-grid">${cards}</div>`)}
    </section>`,
    used: questions.map((question) => question.number),
  };
}

function paperHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((item) => item.index === part.index);
  const used = new Set();
  const blocks = [];
  for (const group of (cpart && cpart.groups) || []) {
    const rendered = groupBlock(exam, part, group);
    rendered.used.forEach((number) => used.add(number));
    if (rendered.html) blocks.push(rendered.html);
  }
  const rest = [];
  for (let n = part.range[0]; n <= part.range[1]; n += 1) {
    if (!used.has(n)) rest.push(gapLine(exam, n, `Question ${n} ______`));
  }
  if (rest.length) {
    blocks.push(`<section class="gel-group" data-group-type="gap"><div class="gel-grid">${rest.join("")}</div></section>`);
  }
  return blocks.join("");
}

export function renderListeningWorkspaceHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((item) => item.index === part.index);
  const figure =
    cpart && cpart.figure
      ? `<figure class="listening-figure"><img src="${esc(cpart.figure)}" alt="${esc(cpart.figureAlt || "Listening diagram")}"></figure>`
      : "";
  const script =
    cpart && cpart.script && !(exam.content && exam.content.audio)
      ? `<p class="practice-script">Shown because this sample has no audio file yet. A recorded test hides the script.</p>
          <pre class="practice-script-body">${esc(cpart.script)}</pre>`
      : "";
  const paper = `<div class="gel-paper" aria-label="Listening questions">${paperHtml(exam, part)}</div>`;
  const mainBody = figure
    ? `<div class="gel-figure-split gel-part-figure-split">
        <div class="gel-figure-col">${figure}</div>
        <div class="gel-figure-questions">${paper}</div>
      </div>`
    : paper;

  return `
    <div class="gel-scroll">
      <section class="gel-part-card">
        <h1>${esc(part.label)}</h1>
        <p>${esc(gelRange(part.instruction))}</p>
      </section>
      ${mainBody}
      <aside id="gel-script" class="gel-script" hidden>
        <h2>Practice script</h2>
        ${script || "<p>No script for this part.</p>"}
      </aside>
    </div>
  `;
}

const PREV_ARROW = `<svg class="gel-arrow-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>`;
const NEXT_ARROW = `<svg class="gel-arrow-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.6 5.4 10 4l8 8-8 8-1.4-1.4L15.2 12z"/></svg>`;

function answeredCount(exam, range) {
  const answers = (exam && exam.answers) || {};
  let count = 0;
  for (let n = range[0]; n <= range[1]; n += 1) {
    if (String(answers[n] || "").trim()) count += 1;
  }
  return count;
}

export function renderListeningFooterHtml(exam, parts) {
  const list = parts || [];
  const current = exam.currentQuestion;
  const first = list.length ? list[0].range[0] : 1;
  const last = list.length ? list[list.length - 1].range[1] : 1;
  const groups = list
    .map((item) => {
      const total = item.range[1] - item.range[0] + 1;
      if (item.index === exam.partIndex) {
        const nums = [];
        for (let n = item.range[0]; n <= item.range[1]; n += 1) {
          const classes = ["gel-footer-num", n === current ? "current" : ""].filter(Boolean).join(" ");
          nums.push(
            `<button type="button" class="${classes}" data-action="goto-question" data-part="${item.index}" data-q="${n}">${n}</button>`
          );
        }
        return `<div class="gel-footer-part open">
          <span class="gel-footer-label">${esc(item.label)}</span>
          <div class="gel-footer-nums">${nums.join("")}</div>
        </div>`;
      }
      const done = answeredCount(exam, item.range);
      return `<button type="button" class="gel-footer-part" data-action="goto-part" data-part="${item.index}">
        <span class="gel-footer-label">${esc(item.label)}</span>
        <span class="gel-footer-count">${done} of ${total}</span>
      </button>`;
    })
    .join("");
  return `<footer id="gel-footer" class="gel-footer" aria-label="Question navigation">
    <div class="gel-arrows">
      <button type="button" class="gel-arrow" data-action="prev-question" aria-label="Previous question" ${current <= first ? "disabled" : ""}>${PREV_ARROW}</button>
      <button type="button" class="gel-arrow gel-arrow-next" data-action="next-question" aria-label="Next question" ${current >= last ? "disabled" : ""}>${NEXT_ARROW}</button>
    </div>
    <div class="gel-footer-parts">${groups}</div>
  </footer>`;
}

export function renderListeningRoomHtml({ exam, part, parts, candidateName, backHash }) {
  const menu = (parts || [])
    .map(
      (item) =>
        `<button type="button" class="gel-menu-item ${item.index === part.index ? "current" : ""}" data-action="goto-part" data-part="${item.index}">${esc(item.label)}</button>`
    )
    .join("");
  return `
    <div class="exam-shell gel-room">
      <header class="gel-top">
        <div class="gel-ident">
          <div class="gel-name">${esc(candidateName)}</div>
          <div id="gel-time" class="gel-time">30 minutes remaining</div>
        </div>
        ${renderListeningAudioHtml(exam)}
        <div class="gel-tools">
          <button type="button" class="gel-finish" data-action="finish-test" data-href="${esc(backHash)}">Finish test</button>
          <span class="gel-icon-btn" aria-hidden="true">${WIFI}</span>
          <button type="button" class="gel-icon-btn" data-action="open-help" aria-label="Help">${BELL}</button>
          <button type="button" class="gel-icon-btn" data-action="toggle-part-menu" aria-label="Parts">${MENU}</button>
          <button type="button" class="gel-icon-btn" data-action="toggle-script" aria-label="Notes">${PENCIL}</button>
          <div id="gel-part-menu" class="gel-menu" hidden>${menu}</div>
        </div>
      </header>
      ${renderListeningWorkspaceHtml(exam, part)}
      ${renderListeningFooterHtml(exam, parts)}
    </div>
  `;
}

let audioEl = null;
let activeExam = null;
let seeking = false;

function getAudioTracks(exam) {
  if (!exam || !exam.content) return [];
  if (Array.isArray(exam.content.audioTracks) && exam.content.audioTracks.length) {
    return exam.content.audioTracks.filter((t) => t && t.url);
  }
  if (exam.content.audio) {
    return [{ url: String(exam.content.audio), title: "" }];
  }
  return [];
}

function trackLabel(exam, tracks) {
  if (tracks.length <= 1) return "";
  const idx = Math.max(0, Math.min(exam.audioTrackIndex || 0, tracks.length - 1));
  return ` (Part ${idx + 1} of ${tracks.length})`;
}

function paintAudio() {
  if (!audioEl || !audioEl.getAttribute("src")) return;
  const note = document.getElementById("listening-audio-note");
  const playBtn = document.getElementById("listening-play");
  const tracks = getAudioTracks(activeExam);
  const suffix = activeExam ? trackLabel(activeExam, tracks) : "";
  if (note) {
    if (audioEl.ended && (!activeExam || (activeExam.audioTrackIndex || 0) >= tracks.length - 1)) {
      note.textContent = "End of recording";
    } else {
      note.textContent = (audioEl.paused ? "Audio is paused" : "Audio is playing") + suffix;
    }
  }
  if (playBtn) playBtn.setAttribute("aria-label", audioEl.paused ? "Play audio" : "Pause audio");
}

function ensureAudio(src) {
  if (!audioEl) {
    audioEl = document.createElement("audio");
    audioEl.id = "listening-audio";
    audioEl.preload = "auto";
    document.body.appendChild(audioEl);
    audioEl.addEventListener("timeupdate", paintAudio);
    audioEl.addEventListener("play", paintAudio);
    audioEl.addEventListener("pause", paintAudio);
    audioEl.addEventListener("ended", () => {
      const tracks = getAudioTracks(activeExam);
      const nextIndex = (activeExam ? activeExam.audioTrackIndex || 0 : 0) + 1;
      if (activeExam && nextIndex < tracks.length) {
        activeExam.audioTrackIndex = nextIndex;
        audioEl.src = tracks[nextIndex].url;
        audioEl.play().catch(() => {
          paintAudio();
        });
        paintAudio();
        return;
      }
      const note = document.getElementById("listening-audio-note");
      if (note) note.textContent = "End of recording";
      paintAudio();
    });
    audioEl.addEventListener("error", () => {
      const note = document.getElementById("listening-audio-note");
      const playBtn = document.getElementById("listening-play");
      if (note) note.textContent = "The audio file could not be played";
      if (playBtn) playBtn.disabled = true;
    });
  }
  if (src && audioEl.getAttribute("src") !== src) audioEl.src = src;
  return audioEl;
}

export function armListeningAutoplay() {
  if (typeof document === "undefined") return;
  ensureAudio("");
}

export function captureListeningPlayback(exam) {
  if (!audioEl || !exam) return;
  exam.audioTime = audioEl.currentTime || 0;
  exam.audioPlaying = !audioEl.paused && !audioEl.ended;
  if (Number.isFinite(audioEl.volume)) exam.audioVolume = audioEl.volume;
}

export function closeListeningUi() {
  activeExam = null;
  if (!audioEl) return;
  audioEl.pause();
  audioEl.remove();
  audioEl = null;
  seeking = false;
}

export function bindListeningPlayer(exam) {
  const playBtn = document.getElementById("listening-play");
  if (!playBtn || playBtn.dataset.bound === "1") return;
  playBtn.dataset.bound = "1";

  activeExam = exam;
  const tracks = getAudioTracks(exam);
  if (!Number.isInteger(exam.audioTrackIndex) || exam.audioTrackIndex < 0 || exam.audioTrackIndex >= tracks.length) {
    exam.audioTrackIndex = 0;
  }
  const src = tracks.length ? tracks[exam.audioTrackIndex].url : "";
  const audio = ensureAudio(src);
  audio.volume = exam.audioVolume ?? 0.8;
  const seek = document.getElementById("listening-seek");
  const volume = document.getElementById("listening-volume");

  playBtn.addEventListener("click", () => {
    if (!audio.src) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    paintAudio();
  });

  if (seek) {
    seek.addEventListener("pointerdown", () => {
      seeking = true;
    });
    seek.addEventListener("input", () => {
      if (!Number.isFinite(audio.duration) || !audio.duration) return;
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
      paintAudio();
    });
    const release = () => {
      seeking = false;
    };
    seek.addEventListener("change", release);
    seek.addEventListener("pointerup", release);
  }

  if (volume) {
    volume.addEventListener("input", () => {
      audio.volume = Number(volume.value) / 100;
      exam.audioVolume = audio.volume;
    });
  }

  if (src && !exam.audioAutoplayAttempted) {
    exam.audioAutoplayAttempted = true;
    audio.play().catch(() => {
      paintAudio();
    });
  }

  paintAudio();
}
