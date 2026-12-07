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
  };
}

export function buildAttempt(exam, finishedAt = new Date()) {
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
  return normalize({
    id,
    bookNumber: set.bookNumber,
    setNumber: set.setNumber,
    moduleKey: mod.key,
    finishedAt: when.toISOString(),
    practiceLengthSeconds: allotted,
    practiceLengthLabel: mod.shortTime,
    timeSpentSeconds,
    band: null,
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

export function updateAttemptBand(attemptId, band, storage = defaultStorage()) {
  if (!attemptId || !storage) return [];
  const next = loadAttempts(storage);
  const bandNumber = Number(band);
  if (band == null || band === "" || !Number.isFinite(bandNumber)) return next;
  const idx = next.findIndex((item) => item.id === String(attemptId));
  if (idx === -1) return next;
  next[idx] = { ...next[idx], band: bandNumber };
  try {
    storage.setItem(LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
  return next;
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
  return `<span class="log-band">${escapeHtml(String(band))}</span>`;
}

function recordFields(attempt) {
  return [
    ["Module", escapeHtml(attempt.moduleTitle)],
    ["Finish time", escapeHtml(formatFinishTime(attempt.finishedAt))],
    ["Practice length", escapeHtml(attempt.practiceLengthLabel)],
    ["Time spent", escapeHtml(formatDuration(attempt.timeSpentSeconds))],
    ["Band", bandCell(attempt.band)],
  ];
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
      <p class="board-subtitle">Each finish is kept in this browser. Practice length is the module time. Time spent is how long the timer ran. The band is left blank.</p>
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
