// Catalog of Cambridge IELTS 4 to 21 (4 sets of tests per book = 72 test sets).
// Books 1–3 are omitted. Contents stay blank until uploaded under data/tests/.

export const BOOK_MIN = 4;
export const BOOK_MAX = 21;
export const SETS_PER_BOOK = 4;

export const MODULES = {
  listening: {
    key: "listening",
    title: "Listening",
    shortTime: "30 min",
    durationSeconds: 30 * 60,
    splitView: false,
    parts: [
      { index: 1, label: "Part 1", range: [1, 10], instruction: "Listen and answer questions 1–10." },
      { index: 2, label: "Part 2", range: [11, 20], instruction: "Listen and answer questions 11–20." },
      { index: 3, label: "Part 3", range: [21, 30], instruction: "Listen and answer questions 21–30." },
      { index: 4, label: "Part 4", range: [31, 40], instruction: "Listen and answer questions 31–40." },
    ],
  },
  reading: {
    key: "reading",
    title: "Reading",
    shortTime: "60 min",
    durationSeconds: 60 * 60,
    splitView: true,
    parts: [
      { index: 1, label: "Part 1", range: [1, 13], instruction: "Read Passage 1 and answer questions 1–13." },
      { index: 2, label: "Part 2", range: [14, 26], instruction: "Read Passage 2 and answer questions 14–26." },
      { index: 3, label: "Part 3", range: [27, 40], instruction: "Read Passage 3 and answer questions 27–40." },
    ],
  },
  writing: {
    key: "writing",
    title: "Writing",
    shortTime: "60 min",
    durationSeconds: 60 * 60,
    splitView: true,
    parts: [
      {
        index: 1,
        label: "Part 1",
        range: [1, 1],
        minWords: 150,
        instruction: "Writing Task 1: Spend about 20 minutes on this task. Write at least 150 words.",
      },
      {
        index: 2,
        label: "Part 2",
        range: [2, 2],
        minWords: 250,
        instruction: "Writing Task 2: Spend about 40 minutes on this task. Write at least 250 words.",
      },
    ],
  },
  speaking: {
    key: "speaking",
    title: "Speaking",
    shortTime: "11–14 min",
    durationSeconds: 14 * 60,
    splitView: false,
    parts: [
      { index: 1, label: "Part 1", range: [1, 1], instruction: "Part 1: Introduction and interview (4–5 minutes)." },
      { index: 2, label: "Part 2", range: [2, 2], instruction: "Part 2: Individual long turn / Cue card (3–4 minutes)." },
      { index: 3, label: "Part 3", range: [3, 3], instruction: "Part 3: Two-way discussion (4–5 minutes)." },
    ],
  },
};

export const MODULE_ORDER = ["listening", "reading", "writing", "speaking"];

export function buildCatalog() {
  const books = [];
  for (let bookNum = BOOK_MIN; bookNum <= BOOK_MAX; bookNum++) {
    const sets = [];
    for (let setNum = 1; setNum <= SETS_PER_BOOK; setNum++) {
      sets.push({
        id: `c${bookNum}-t${setNum}`,
        bookNumber: bookNum,
        setNumber: setNum,
        title: `Test ${setNum}`,
        fullTitle: `Cambridge IELTS ${bookNum} — Test ${setNum}`,
        hasContent: false,
        contentPath: `./data/tests/cambridge-${bookNum}/test-${setNum}.json`,
      });
    }
    books.push({
      bookNumber: bookNum,
      id: `cambridge-${bookNum}`,
      title: `Cambridge IELTS ${bookNum}`,
      shortTitle: `Cambridge ${bookNum}`,
      sets,
    });
  }
  return books;
}

export const CAMBRIDGE_BOOKS = buildCatalog();

export function getBook(bookNumber) {
  const n = Number(bookNumber);
  return CAMBRIDGE_BOOKS.find((b) => b.bookNumber === n) || null;
}

export function getTestSet(bookNumber, setNumber) {
  const book = getBook(bookNumber);
  if (!book) return null;
  const s = Number(setNumber);
  return book.sets.find((item) => item.setNumber === s) || null;
}

export async function loadTestSetContent(bookNumber, setNumber) {
  const set = getTestSet(bookNumber, setNumber);
  if (!set || !set.hasContent) return null;
  try {
    const res = await fetch(set.contentPath);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// A test file may be one module (`"module": "reading"`) or a combined object
// with listening / reading / writing / speaking keys. Older reading files that
// only have a top-level `parts` array still load as reading.
export async function loadModuleContent(contentPath, moduleKey) {
  if (!contentPath || !moduleKey) return null;
  try {
    const res = await fetch(contentPath, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    if (data[moduleKey] && typeof data[moduleKey] === "object") return data[moduleKey];
    if (data.module === moduleKey) return data;
    if (moduleKey === "reading" && Array.isArray(data.parts)) return data;
    return null;
  } catch {
    return null;
  }
}

function extractStoredAnswerKey(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  if (body.answerKey && typeof body.answerKey === "object" && !Array.isArray(body.answerKey)) {
    return body.answerKey;
  }
  const key = {};
  for (const [k, v] of Object.entries(body)) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= 40) key[n] = v;
  }
  return Object.keys(key).length > 0 ? key : null;
}

function recordingPartOrder(title) {
  const match = String(title || "").match(/\b(?:part|section)\s*(\d+)\b/i);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

export async function loadStoredModuleContent(setId, moduleKey, fetchFn = fetch) {
  if (!setId || !moduleKey) return null;
  const qParams = new URLSearchParams({ setId, module: moduleKey, full: "1" });
  let content = null;

  try {
    const res = await fetchFn(`./api/questions?${qParams.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const record = await res.json();
      if (record && record.body && typeof record.body === "object") {
        content = { ...record.body };
      }
    }
  } catch {
    // Ignore storage errors and fall back cleanly.
  }

  if (moduleKey === "listening" || moduleKey === "reading") {
    try {
      const res = await fetchFn(`./api/answers?${qParams.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const record = await res.json();
        const key = extractStoredAnswerKey(record && record.body);
        if (key) {
          content = content ? { ...content, answerKey: key } : { module: moduleKey, parts: [], answerKey: key };
        }
      }
    } catch {
      // Ignore answer lookup errors.
    }
  }

  if (moduleKey === "listening") {
    try {
      const rParams = new URLSearchParams({ setId, module: "listening" });
      const res = await fetchFn(`./api/recordings?${rParams.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const rawList = Array.isArray(data && data.recordings) ? data.recordings : [];
        const sorted = rawList
          .filter((item) => item && item.id)
          .slice()
          .sort((a, b) => {
            const diff = recordingPartOrder(a.title) - recordingPartOrder(b.title);
            if (diff !== 0) return diff;
            return String(a.title || "").localeCompare(String(b.title || ""), undefined, { numeric: true });
          });
        if (sorted.length && !(content && content.audio)) {
          const audioTracks = sorted.map((item) => ({
            url: `./api/recordings/${encodeURIComponent(item.id)}`,
            title: String(item.title || ""),
          }));
          const audioUrl = audioTracks[0].url;
          content = content
            ? { ...content, audio: audioUrl, audioTracks }
            : { module: "listening", parts: [], audio: audioUrl, audioTracks };
        }
      }
    } catch {
      // Ignore recording lookup errors.
    }
  }

  return content;
}
