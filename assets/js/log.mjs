// Exercise log. Finished modules are kept in this browser. Bands stay empty
// until a scorer exists; this module does not score answers or store them.

import { MODULES, getTestSet } from "../../data/catalog.mjs";

export const LOG_STORAGE_KEY = "ielts-mock-exercise-log";

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function defaultStorage() {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts = [];
  if (hours) parts.push(`${hours} h`);
  if (minutes) parts.push(`${minutes} min`);
  if (secs || parts.length === 0) parts.push(`${secs} sec`);
  return parts.join(" ");
}

export function formatFinishTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function finishCountLabel(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return "No finishes yet";
  if (n === 1) return "1 finish saved in this browser";
  return `${n} finishes saved in this browser`;
}

function normalizeWrongAnswers(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const number = Number(item.number);
    if (!Number.isInteger(number) || number < 1 || number > 100) continue;
    const given = String(item.given ?? "").trim().slice(0, 160);
    const expected = String(item.expected ?? "").trim().slice(0, 160);
    if (!expected) continue;
    out.push({ number, given, expected });
    if (out.length >= 40) break;
  }
  return out;
}

function normalizeAiCriteria(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const keys = [
    "taskAchievement",
    "coherenceAndCohesion",
    "lexicalResource",
    "grammaticalRangeAndAccuracy",
  ];
  const out = {};
  for (const key of keys) {
    const val = raw[key];
    if (val === null || val === undefined || val === "") continue;
    const num = Number(val);
    if (Number.isFinite(num)) out[key] = Math.round(Math.min(9, Math.max(0, num)) * 2) / 2;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function normalizeAiResponse(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const model = String(raw.model || "").trim().slice(0, 120);
  const bandNum = Number(raw.band);
  const band = raw.band == null || raw.band === "" || !Number.isFinite(bandNum) ? null : bandNum;
  const criteria = normalizeAiCriteria(raw.criteria);
  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter((t) => t && typeof t === "object")
        .map((t) => ({
          index: Number(t.index) || 1,
          band: t.band == null || t.band === "" || !Number.isFinite(Number(t.band)) ? null : Number(t.band),
          comment: String(t.comment || "").trim().slice(0, 800),
        }))
        .slice(0, 4)
    : [];
  const generalComment = String(raw.generalComment || "").trim().slice(0, 2000);
  const comments = Array.isArray(raw.comments)
    ? raw.comments.map((c) => String(c || "").trim().slice(0, 500)).filter(Boolean).slice(0, 8)
    : [];
  const disclaimer = String(raw.disclaimer || "").trim().slice(0, 300);
  if (!model && band === null && !criteria && tasks.length === 0 && !generalComment && comments.length === 0) {
    return null;
  }
  return { model, band, criteria, tasks, generalComment, comments, disclaimer };
}

function normalize(raw) {
  if (!raw || typeof raw !== "object") return null;
  const set = getTestSet(raw.bookNumber, raw.setNumber);
  const mod = MODULES[raw.moduleKey];
  if (!set || !mod) return null;
  const finished = new Date(raw.finishedAt);
  if (Number.isNaN(finished.getTime())) return null;
  const practiceLengthSeconds = Number.isFinite(Number(raw.practiceLengthSeconds))
    ? Math.max(0, Math.floor(Number(raw.practiceLengthSeconds)))
    : mod.durationSeconds;
  const timeSpentSeconds = Number.isFinite(Number(raw.timeSpentSeconds))
    ? Math.max(0, Math.floor(Number(raw.timeSpentSeconds)))
    : 0;
  const bandNumber = Number(raw.band);
  const band =
    raw.band == null || raw.band === "" || !Number.isFinite(bandNumber) ? null : bandNumber;
  const rawScoreNum = Number(raw.rawScore);
  const rawScore =
    raw.rawScore == null || raw.rawScore === "" || !Number.isInteger(rawScoreNum) || rawScoreNum < 0 || rawScoreNum > 100
      ? null
      : rawScoreNum;
  const totalNum = Number(raw.totalQuestions);
  const totalQuestions =
    raw.totalQuestions != null && Number.isInteger(totalNum) && totalNum > 0 && totalNum <= 100
      ? totalNum
      : rawScore !== null
        ? 40
        : null;
  const wrongAnswers = normalizeWrongAnswers(raw.wrongAnswers);
  const aiResponse = normalizeAiResponse(raw.aiResponse);
  const label =
    typeof raw.practiceLengthLabel === "string" && raw.practiceLengthLabel.trim()
      ? raw.practiceLengthLabel.trim().slice(0, 40)
      : mod.shortTime;
  const idSource = raw.id == null ? finished.getTime() : raw.id;
  return {
    id: String(idSource).slice(0, 80),
    bookNumber: set.bookNumber,
    setNumber: set.setNumber,
    moduleKey: mod.key,
    title: set.fullTitle,
    moduleTitle: mod.title,
    finishedAt: finished.toISOString(),
    practiceLengthSeconds,
    practiceLengthLabel: label,
    timeSpentSeconds,
    band,
    rawScore,
    totalQuestions,
    wrongAnswers,
    aiResponse,
  };
}

export function buildAttempt(exam, finishedAt = new Date(), details = null) {
  if (!exam) return null;
  const mod = MODULES[exam.moduleKey];
  const set = getTestSet(exam.bookNumber, exam.setNumber);
  if (!mod || !set) return null;
  const when = finishedAt instanceof Date ? finishedAt : new Date(finishedAt);
  if (Number.isNaN(when.getTime())) return null;
  const allotted = mod.durationSeconds;
  const remaining = Number(exam.remainingSeconds);
  const timeSpentSeconds = Number.isFinite(remaining)
    ? Math.max(0, Math.min(allotted, allotted - Math.floor(remaining)))
    : 0;
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${when.getTime()}-${Math.random().toString(16).slice(2)}`;
  const marked = details && details.marked ? details : null;
  return normalize({
    id,
    bookNumber: set.bookNumber,
    setNumber: set.setNumber,
    moduleKey: mod.key,
    finishedAt: when.toISOString(),
    practiceLengthSeconds: allotted,
    practiceLengthLabel: mod.shortTime,
    timeSpentSeconds,
    band: marked && marked.band != null ? marked.band : null,
    rawScore: marked && marked.raw != null ? marked.raw : null,
    totalQuestions: marked && marked.total != null ? marked.total : null,
    wrongAnswers: marked && Array.isArray(marked.wrongAnswers) ? marked.wrongAnswers : [],
    aiResponse: details && details.aiResponse ? details.aiResponse : null,
  });
}

export function loadAttempts(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(LOG_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalize).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveAttempt(attempt, storage = defaultStorage()) {
  const next = loadAttempts(storage);
  const record = normalize(attempt);
  if (!record || !storage) return next;
  next.push(record);
  try {
    storage.setItem(LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Finish still returns the candidate to the board if storage is full or blocked.
  }
  return next;
}

export function updateAttemptDetails(attemptId, patch, storage = defaultStorage()) {
  if (!attemptId || !patch || !storage) return [];
  const next = loadAttempts(storage);
  const idx = next.findIndex((item) => item.id === String(attemptId));
  if (idx === -1) return next;
  const updated = normalize({ ...next[idx], ...patch });
  if (!updated) return next;
  next[idx] = updated;
  try {
    storage.setItem(LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
  return next;
}

export function updateAttemptBand(attemptId, band, storage = defaultStorage()) {
  const bandNumber = Number(band);
  if (band == null || band === "" || !Number.isFinite(bandNumber)) {
    return storage ? loadAttempts(storage) : [];
  }
  return updateAttemptDetails(attemptId, { band: bandNumber }, storage);
}

export function deleteAttempt(attemptId, storage = defaultStorage()) {
  if (!attemptId || !storage) return { removed: null, remaining: storage ? loadAttempts(storage) : [] };
  const list = loadAttempts(storage);
  const idx = list.findIndex((item) => item.id === String(attemptId));
  if (idx === -1) return { removed: null, remaining: list };
  const removed = list[idx];
  const remaining = list.filter((_, i) => i !== idx);
  try {
    storage.setItem(LOG_STORAGE_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore storage errors.
  }
  return { removed, remaining };
}

export function attemptsInTimeOrder(attempts) {
  return [...attempts].sort((a, b) => {
    if (a.finishedAt !== b.finishedAt) return a.finishedAt < b.finishedAt ? 1 : -1;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
}

export function attemptsInTestOrder(attempts) {
  const groups = new Map();
  for (const attempt of attempts) {
    const key = `${attempt.bookNumber}-${attempt.setNumber}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(attempt);
  }
  return [...groups.values()]
    .map((records) => ({
      bookNumber: records[0].bookNumber,
      setNumber: records[0].setNumber,
      title: records[0].title,
      records: attemptsInTimeOrder(records),
    }))
    .sort((a, b) => a.bookNumber - b.bookNumber || a.setNumber - b.setNumber);
}

function bandCell(band) {
  if (band == null) {
    return `<span class="log-band" title="Not scored"><span class="visually-hidden">Not scored</span><span aria-hidden="true">—</span></span>`;
  }
  return `<span class="log-band">${escapeHtml(Number(band).toFixed(1))}</span>`;
}

function deleteButtonHtml(attempt) {
  return `<button type="button" class="btn btn-outline btn-sm log-delete-btn" data-action="delete-log-attempt" data-attempt-id="${escapeHtml(attempt.id)}" data-attempt-label="${escapeHtml(`${attempt.title} — ${attempt.moduleTitle}`)}">Delete</button>`;
}

function detailLinkHtml(attempt) {
  return `<span class="log-row-actions"><a class="log-detail-link" href="#log/detail/${encodeURIComponent(attempt.id)}">View &rarr;</a>${deleteButtonHtml(attempt)}</span>`;
}

function recordFields(attempt) {
  return [
    ["Module", escapeHtml(attempt.moduleTitle)],
    ["Finish time", escapeHtml(formatFinishTime(attempt.finishedAt))],
    ["Practice length", escapeHtml(attempt.practiceLengthLabel)],
    ["Time spent", escapeHtml(formatDuration(attempt.timeSpentSeconds))],
    ["Band", bandCell(attempt.band)],
    ["Details", detailLinkHtml(attempt)],
  ];
}

const LOG_CRITERIA_LABELS = [
  ["taskAchievement", "Task Achievement / Response"],
  ["coherenceAndCohesion", "Coherence & Cohesion"],
  ["lexicalResource", "Lexical Resource"],
  ["grammaticalRangeAndAccuracy", "Grammatical Range & Accuracy"],
];

function renderObjectiveDetailBody(attempt) {
  const total = attempt.totalQuestions || 40;
  const wrong = Array.isArray(attempt.wrongAnswers) ? attempt.wrongAnswers : [];
  if (attempt.rawScore == null && wrong.length === 0) {
    return `<section class="log-detail-card">
      <h2>Wrong answers</h2>
      <p class="log-detail-empty">No answer key was available when this test was finished.</p>
    </section>`;
  }
  const wrongListHtml =
    wrong.length === 0
      ? `<p class="log-detail-empty">No wrong answers — full marks (${escapeHtml(`${attempt.rawScore} / ${total}`)})!</p>`
      : `<ul class="log-wrong-list">
          ${wrong
            .map((w) => {
              const givenText = w.given ? escapeHtml(w.given) : `<span class="log-blank">(blank)</span>`;
              return `<li class="log-wrong-item">
                <strong class="log-wrong-q">Q${escapeHtml(w.number)}</strong>
                <span class="log-wrong-given">Your answer: ${givenText}</span>
                <span class="log-wrong-expected">Correct: <strong>${escapeHtml(w.expected)}</strong></span>
              </li>`;
            })
            .join("")}
        </ul>`;
  return `<section class="log-detail-card">
    <h2>Wrong answers (${escapeHtml(String(wrong.length))})</h2>
    ${wrongListHtml}
  </section>`;
}

function renderAiDetailBody(attempt) {
  const ai = attempt.aiResponse;
  if (!ai) {
    return `<section class="log-detail-card">
      <h2>AI model response</h2>
      <p class="log-detail-empty">No AI response was recorded for this attempt.</p>
    </section>`;
  }
  const criteriaHtml = ai.criteria
    ? `<div class="log-ai-criteria">
        ${LOG_CRITERIA_LABELS.filter(([key]) => ai.criteria[key] != null)
          .map(
            ([key, label]) =>
              `<span class="log-ai-criterion"><span>${escapeHtml(label)}:</span> <strong>${escapeHtml(Number(ai.criteria[key]).toFixed(1))}</strong></span>`
          )
          .join("")}
      </div>`
    : "";
  const tasksHtml =
    ai.tasks && ai.tasks.length > 0
      ? `<div class="log-ai-tasks">
          ${ai.tasks
            .map((t) => {
              const tBand = t.band != null ? ` (Band ${Number(t.band).toFixed(1)})` : "";
              return `<p class="log-ai-task"><strong>Task ${escapeHtml(t.index)}${escapeHtml(tBand)}:</strong> ${escapeHtml(t.comment)}</p>`;
            })
            .join("")}
        </div>`
      : "";
  const generalHtml = ai.generalComment
    ? `<p class="log-ai-general"><strong>General comment:</strong> ${escapeHtml(ai.generalComment)}</p>`
    : "";
  const commentsHtml =
    ai.comments && ai.comments.length > 0
      ? `<ul class="log-ai-comments">
          ${ai.comments.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
        </ul>`
      : "";
  const disclaimerHtml = ai.disclaimer
    ? `<p class="log-ai-disclaimer">${escapeHtml(ai.disclaimer)}</p>`
    : "";
  return `<section class="log-detail-card log-ai-feedback">
    <h2>AI model response</h2>
    ${criteriaHtml}
    ${generalHtml}
    ${tasksHtml}
    ${commentsHtml}
    ${disclaimerHtml}
  </section>`;
}

export function renderExerciseLogDetailHtml({ attempt, backHash = "#log/time" } = {}) {
  const backLink = `<div class="breadcrumb-bar">
    <a class="btn btn-outline btn-sm" href="${escapeHtml(backHash)}">&larr; Back to Exercise Log</a>
  </div>`;
  if (!attempt) {
    return `<div class="container board-page log-detail-page">
      ${backLink}
      <section class="log-detail-card">
        <h1>Log entry not found</h1>
        <p class="log-detail-empty">This exercise log entry could not be found in this browser.</p>
      </section>
    </div>`;
  }
  const bandVal = attempt.band != null ? attempt.band : attempt.aiResponse && attempt.aiResponse.band;
  const bandText = bandVal != null ? Number(bandVal).toFixed(1) : "Not scored";
  const isObjective = attempt.moduleKey === "listening" || attempt.moduleKey === "reading";
  const total = attempt.totalQuestions || 40;
  const thirdMetricLabel = isObjective ? "Raw score" : attempt.moduleKey === "writing" ? "AI model" : "Practice length";
  const thirdMetricValue = isObjective
    ? attempt.rawScore != null
      ? `${attempt.rawScore} / ${total}`
      : "Not scored"
    : attempt.moduleKey === "writing"
      ? (attempt.aiResponse && attempt.aiResponse.model) || "—"
      : attempt.practiceLengthLabel;

  const bodyHtml = isObjective
    ? renderObjectiveDetailBody(attempt)
    : attempt.moduleKey === "writing"
      ? renderAiDetailBody(attempt)
      : `<section class="log-detail-card">
          <h2>Session details</h2>
          <p class="log-detail-empty">Speaking logs record finish time and time consumption.</p>
        </section>`;

  return `<div class="container board-page log-detail-page" data-mod="${escapeHtml(attempt.moduleKey)}">
    ${backLink}
    <section class="set-header-card">
      <div class="log-detail-head">
        <div>
          <h1>${escapeHtml(attempt.title)} — ${escapeHtml(attempt.moduleTitle)}</h1>
          <p class="board-subtitle">Finished ${escapeHtml(formatFinishTime(attempt.finishedAt))}</p>
        </div>
        <div class="log-detail-head-actions">
          <a class="btn btn-outline btn-sm" href="#prep/${attempt.bookNumber}/${attempt.setNumber}/${attempt.moduleKey}">Open test</a>
          ${deleteButtonHtml(attempt)}
        </div>
      </div>
    </section>
    <section class="log-detail-metrics" aria-label="Attempt summary">
      <div class="log-detail-metric">
        <span class="log-detail-metric-label">Time consumption</span>
        <strong class="log-detail-metric-value">${escapeHtml(formatDuration(attempt.timeSpentSeconds))}</strong>
        <span class="log-detail-metric-sub">of ${escapeHtml(attempt.practiceLengthLabel)}</span>
      </div>
      <div class="log-detail-metric">
        <span class="log-detail-metric-label">${escapeHtml(thirdMetricLabel)}</span>
        <strong class="log-detail-metric-value">${escapeHtml(thirdMetricValue)}</strong>
      </div>
      <div class="log-detail-metric">
        <span class="log-detail-metric-label">IELTS band</span>
        <strong class="log-detail-metric-value">${escapeHtml(bandText)}</strong>
      </div>
    </section>
    ${bodyHtml}
  </div>`;
}

function recordCells(attempt, { includeTest }) {
  const fields = recordFields(attempt);
  const testCell = includeTest
    ? `<td><a href="#prep/${attempt.bookNumber}/${attempt.setNumber}/${attempt.moduleKey}">${escapeHtml(attempt.title)}</a></td>`
    : "";
  return `<tr data-attempt-id="${escapeHtml(attempt.id)}" data-mod="${escapeHtml(attempt.moduleKey)}">
    ${testCell}
    ${fields.map(([label, value]) => `<td data-label="${escapeHtml(label)}">${value}</td>`).join("")}
  </tr>`;
}

function recordCard(attempt, { includeTest }) {
  const title = includeTest
    ? `<h3 class="log-card-title"><a href="#prep/${attempt.bookNumber}/${attempt.setNumber}/${attempt.moduleKey}">${escapeHtml(attempt.title)}</a></h3>`
    : "";
  const rows = recordFields(attempt)
    .map(
      ([label, value]) => `<div class="log-card-row">
        <dt>${escapeHtml(label)}</dt>
        <dd>${value}</dd>
      </div>`
    )
    .join("");
  return `<article class="log-card" data-mod="${escapeHtml(attempt.moduleKey)}">
    ${title}
    <dl class="log-card-fields">${rows}</dl>
  </article>`;
}

function tableHead({ includeTest }) {
  const testHead = includeTest ? `<th scope="col">Test</th>` : "";
  return `<thead>
    <tr>
      ${testHead}
      <th scope="col">Module</th>
      <th scope="col">Finish time</th>
      <th scope="col">Practice length</th>
      <th scope="col">Time spent</th>
      <th scope="col">Band</th>
      <th scope="col">Details</th>
    </tr>
  </thead>`;
}

function renderTable(records, { includeTest, caption }) {
  const rows = records.map((attempt) => recordCells(attempt, { includeTest })).join("");
  const cards = records.map((attempt) => recordCard(attempt, { includeTest })).join("");
  return `<div class="log-records">
    <div class="log-table-wrap">
      <table class="log-table">
        <caption class="visually-hidden">${escapeHtml(caption)}</caption>
        ${tableHead({ includeTest })}
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="log-cards">${cards}</div>
  </div>`;
}

function renderEmpty(backHash) {
  return `<div class="log-empty" role="status">
    <h2>Nothing is finished yet</h2>
    <p>Finish a Listening, Reading, Writing, or Speaking module. The finish time, practice length, time spent, and band are kept in this browser.</p>
    <a class="btn btn-primary" href="${escapeHtml(backHash)}">Back to Main Test Board</a>
  </div>`;
}

function renderTimeOrder(attempts) {
  return renderTable(attemptsInTimeOrder(attempts), {
    includeTest: true,
    caption: "Finished modules in time order",
  });
}

function renderTestOrder(attempts) {
  return attemptsInTestOrder(attempts)
    .map((group) => {
      const headingId = `log-test-${group.bookNumber}-${group.setNumber}`;
      return `<section class="log-group" aria-labelledby="${headingId}">
        <h2 id="${headingId}"><a href="#board/catalogue">${escapeHtml(group.title)}</a></h2>
        ${renderTable(group.records, {
          includeTest: false,
          caption: `${group.title} finishes`,
        })}
      </section>`;
    })
    .join("");
}

export function renderExerciseLogHtml({ attempts, mode, backHash }) {
  const safeMode = mode === "test" ? "test" : "time";
  const list = (Array.isArray(attempts) ? attempts : []).map(normalize).filter(Boolean);
  const body = list.length === 0 ? renderEmpty(backHash || "#board") : safeMode === "test" ? renderTestOrder(list) : renderTimeOrder(list);
  const timeSelected = safeMode === "time";
  return `<div class="container board-page log-page" data-log-mode="${safeMode}">
    <div class="breadcrumb-bar">
      <a class="btn btn-outline btn-sm" href="${escapeHtml(backHash || "#board")}">&larr; Back to Main Test Board</a>
    </div>
    <section class="set-header-card">
      <h1>Exercise Log</h1>
      <p class="board-subtitle">Each finish is kept in this browser with time spent, raw scores and wrong answers for Listening/Reading, and AI feedback for Writing.</p>
    </section>
    <nav class="parallel-modes-bar" role="tablist" aria-label="Exercise log order">
      <a role="tab" aria-selected="${timeSelected ? "true" : "false"}" class="parallel-mode-tab${timeSelected ? " active" : ""}" href="#log/time">
        <span class="parallel-mode-title">Time order</span>
        <span class="parallel-mode-sub">Each finish, newest first</span>
      </a>
      <a role="tab" aria-selected="${timeSelected ? "false" : "true"}" class="parallel-mode-tab${timeSelected ? "" : " active"}" href="#log/test">
        <span class="parallel-mode-title">Test order</span>
        <span class="parallel-mode-sub">Every finished test</span>
      </a>
    </nav>
    ${body}
  </div>`;
}

export function renderExerciseLogEntryHtml(count) {
  return `<a class="exercise-log-entry" href="#log">
    <span class="exercise-log-entry-copy">
      <span class="exercise-log-entry-title">Exercise Log</span>
      <span class="exercise-log-entry-sub">${escapeHtml(finishCountLabel(count))}</span>
    </span>
    <span class="exercise-log-entry-go" aria-hidden="true">Open</span>
  </a>`;
}
