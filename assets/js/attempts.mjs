// Finished attempts stay in the browser. A record is the book, test, module,
// finish time, and an optional IELTS band. Question text and answers are not stored.

import { BOOK_MAX, BOOK_MIN, MODULE_ORDER, SETS_PER_BOOK } from "../../data/catalog.mjs";

export const ATTEMPT_STORAGE_KEY = "ielts.mock.attempts";

const MAX_ATTEMPTS = 400;

const TIME_FORMAT = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

function isModuleKey(value) {
  return MODULE_ORDER.includes(value);
}

export function formatBand(band) {
  if (band === null || band === undefined || band === "") return "";
  const n = typeof band === "number" ? band : Number(band);
  if (!Number.isFinite(n)) return "";
  const doubled = Math.round(n * 2);
  if (Math.abs(doubled / 2 - n) > 1e-9) return "";
  if (doubled < 0 || doubled > 18) return "";
  return (doubled / 2).toFixed(1);
}

export function normalizeAttempt(raw) {
  if (!raw || typeof raw !== "object") return null;
  const bookNumber = Number(raw.bookNumber);
  const setNumber = Number(raw.setNumber);
  const finishedAt = typeof raw.finishedAt === "string" ? raw.finishedAt : "";
  if (!Number.isInteger(bookNumber) || bookNumber < BOOK_MIN || bookNumber > BOOK_MAX) return null;
  if (!Number.isInteger(setNumber) || setNumber < 1 || setNumber > SETS_PER_BOOK) return null;
  if (!isModuleKey(raw.moduleKey)) return null;
  const finishedMs = new Date(finishedAt).getTime();
  if (Number.isNaN(finishedMs)) return null;
  const bandText = formatBand(raw.band);
  return {
    bookNumber,
    setNumber,
    moduleKey: raw.moduleKey,
    finishedAt: new Date(finishedMs).toISOString(),
    band: bandText ? Number(bandText) : null,
  };
}

export function loadAttempts(storage) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(ATTEMPT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.attempts) ? parsed.attempts : [];
    return list.map(normalizeAttempt).filter(Boolean);
  } catch {
    return [];
  }
}

function saveAttempts(storage, attempts) {
  const clean = attempts
    .map(normalizeAttempt)
    .filter(Boolean)
    .sort((a, b) => new Date(a.finishedAt) - new Date(b.finishedAt))
    .slice(-MAX_ATTEMPTS);
  storage.setItem(ATTEMPT_STORAGE_KEY, JSON.stringify({ v: 1, attempts: clean }));
}

export function rememberFinish(storage, input) {
  if (!storage || !input) return null;
  const attempt = normalizeAttempt({
    bookNumber: input.bookNumber,
    setNumber: input.setNumber,
    moduleKey: input.moduleKey,
    finishedAt: input.finishedAt || new Date().toISOString(),
    band: input.band,
  });
  if (!attempt) return null;
  try {
    const attempts = loadAttempts(storage);
    const existingIdx = attempts.findIndex(
      (item) =>
        item.bookNumber === attempt.bookNumber &&
        item.setNumber === attempt.setNumber &&
        item.moduleKey === attempt.moduleKey &&
        item.finishedAt === attempt.finishedAt
    );
    if (existingIdx !== -1) {
      attempts[existingIdx] = attempt;
    } else {
      attempts.push(attempt);
    }
    saveAttempts(storage, attempts);
  } catch {
    return null;
  }
  return attempt;
}

export function forgetFinish(storage, target) {
  if (!storage || !target) return false;
  const bookNumber = Number(target.bookNumber);
  const setNumber = Number(target.setNumber);
  const moduleKey = target.moduleKey;
  const targetMs = new Date(target.finishedAt).getTime();
  if (!Number.isInteger(bookNumber) || !Number.isInteger(setNumber) || !isModuleKey(moduleKey) || Number.isNaN(targetMs)) {
    return false;
  }
  try {
    const attempts = loadAttempts(storage);
    const targetIso = new Date(targetMs).toISOString();
    let removeIdx = attempts.findIndex(
      (item) =>
        item.bookNumber === bookNumber &&
        item.setNumber === setNumber &&
        item.moduleKey === moduleKey &&
        item.finishedAt === targetIso
    );
    if (removeIdx === -1) {
      let bestDiff = Infinity;
      for (let i = 0; i < attempts.length; i++) {
        const item = attempts[i];
        if (item.bookNumber !== bookNumber || item.setNumber !== setNumber || item.moduleKey !== moduleKey) {
          continue;
        }
        const diff = Math.abs(new Date(item.finishedAt).getTime() - targetMs);
        if (diff <= 5000 && diff < bestDiff) {
          bestDiff = diff;
          removeIdx = i;
        }
      }
    }
    if (removeIdx === -1) return false;
    attempts.splice(removeIdx, 1);
    saveAttempts(storage, attempts);
    return true;
  } catch {
    return false;
  }
}

export function latestAttempt(attempts, { bookNumber, setNumber, moduleKey }) {
  let best = null;
  let bestTime = -Infinity;
  for (const attempt of attempts || []) {
    if (!attempt) continue;
    if (attempt.bookNumber !== bookNumber || attempt.setNumber !== setNumber || attempt.moduleKey !== moduleKey) {
      continue;
    }
    const time = new Date(attempt.finishedAt).getTime();
    if (Number.isNaN(time) || time < bestTime) continue;
    best = attempt;
    bestTime = time;
  }
  return best;
}

export function mostRecentAttempt(attempts, filter = {}) {
  let best = null;
  let bestTime = -Infinity;
  for (const attempt of attempts || []) {
    if (!attempt) continue;
    if (filter.bookNumber != null && attempt.bookNumber !== filter.bookNumber) continue;
    if (filter.setNumber != null && attempt.setNumber !== filter.setNumber) continue;
    if (filter.moduleKey && attempt.moduleKey !== filter.moduleKey) continue;
    const time = new Date(attempt.finishedAt).getTime();
    if (Number.isNaN(time) || time < bestTime) continue;
    best = attempt;
    bestTime = time;
  }
  return best;
}

export function formatFinishTime(iso, options = {}) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(options.locale, {
    ...TIME_FORMAT,
    timeZone: options.timeZone,
  }).format(date);
}

export function attemptSummaryParts(attempt, options) {
  if (!attempt) return null;
  const time = formatFinishTime(attempt.finishedAt, options);
  if (!time) return null;
  const band = formatBand(attempt.band);
  return {
    finished: `Most recently finished ${time}`,
    band: band ? `Band ${band}` : "",
  };
}
