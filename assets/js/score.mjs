// Automatic marking for Listening and Academic Reading.
// Each of the 40 questions is worth one raw mark. Bands 4 to 9 use the
// published IDP raw-score converters:
//   Listening: 11–40, as printed on the IDP Listening table
//     (for example https://ielts.idp.com/thailand/results/how-ielts-is-marked).
//   Academic Reading: 4–40, as printed on the IDP Academic Reading table
//     (for example https://ielts.idp.com/egypt/results/scores/reading).
// General Training Reading uses a different table and is not applied here.
// Raw scores below those printed rows continue down the same half-band
// scale so every mark from 0 to 40 has one band.

export const QUESTION_COUNT = 40;

export const LISTENING_RAW_TO_BAND = [
  { min: 39, max: 40, band: 9 },
  { min: 37, max: 38, band: 8.5 },
  { min: 35, max: 36, band: 8 },
  { min: 32, max: 34, band: 7.5 },
  { min: 30, max: 31, band: 7 },
  { min: 26, max: 29, band: 6.5 },
  { min: 23, max: 25, band: 6 },
  { min: 18, max: 22, band: 5.5 },
  { min: 16, max: 17, band: 5 },
  { min: 13, max: 15, band: 4.5 },
  { min: 11, max: 12, band: 4 },
  { min: 8, max: 10, band: 3.5 },
  { min: 6, max: 7, band: 3 },
  { min: 4, max: 5, band: 2.5 },
  { min: 3, max: 3, band: 2 },
  { min: 2, max: 2, band: 1.5 },
  { min: 1, max: 1, band: 1 },
  { min: 0, max: 0, band: 0 },
];

export const ACADEMIC_READING_RAW_TO_BAND = [
  { min: 39, max: 40, band: 9 },
  { min: 37, max: 38, band: 8.5 },
  { min: 35, max: 36, band: 8 },
  { min: 33, max: 34, band: 7.5 },
  { min: 30, max: 32, band: 7 },
  { min: 27, max: 29, band: 6.5 },
  { min: 23, max: 26, band: 6 },
  { min: 19, max: 22, band: 5.5 },
  { min: 15, max: 18, band: 5 },
  { min: 13, max: 14, band: 4.5 },
  { min: 10, max: 12, band: 4 },
  { min: 8, max: 9, band: 3.5 },
  { min: 6, max: 7, band: 3 },
  { min: 4, max: 5, band: 2.5 },
  { min: 3, max: 3, band: 2 },
  { min: 2, max: 2, band: 1.5 },
  { min: 1, max: 1, band: 1 },
  { min: 0, max: 0, band: 0 },
];

const TABLES = {
  listening: LISTENING_RAW_TO_BAND,
  reading: ACADEMIC_READING_RAW_TO_BAND,
};

export function rawToBand(moduleKey, raw) {
  const table = TABLES[moduleKey];
  if (!table) return null;
  const score = Number(raw);
  if (!Number.isInteger(score) || score < 0 || score > QUESTION_COUNT) return null;
  const row = table.find((item) => score >= item.min && score <= item.max);
  return row ? row.band : null;
}

export function formatBand(band) {
  const n = Number(band);
  if (!Number.isFinite(n)) return "";
  return n.toFixed(1);
}

export function normaliseAnswer(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function expandOptionals(text) {
  const bits = [];
  const re = /\(([^)]*)\)|[^()]+/g;
  let match = re.exec(text);
  while (match) {
    bits.push(match[1] === undefined ? { text: match[0], optional: false } : { text: match[1], optional: true });
    match = re.exec(text);
  }
  if (!bits.length) return [text];
  let variants = [""];
  for (const bit of bits) {
    const next = [];
    for (const prefix of variants) {
      next.push(prefix + bit.text);
      if (bit.optional) next.push(prefix);
    }
    variants = next;
  }
  return variants;
}

function splitAlternatives(text) {
  const parts = [];
  let current = "";
  let depth = 0;
  for (const ch of text) {
    if (ch === "(") depth += 1;
    if (ch === ")" && depth > 0) depth -= 1;
    if (ch === "/" && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

export function acceptedForms(expected) {
  const list = Array.isArray(expected) ? expected : [expected];
  const forms = [];
  for (const item of list) {
    const text = String(item ?? "").trim();
    if (!text) continue;
    for (const piece of splitAlternatives(text)) {
      for (const variant of expandOptionals(piece)) {
        const form = normaliseAnswer(variant);
        if (form && !forms.includes(form)) forms.push(form);
      }
    }
  }
  return forms;
}

export function answersMatch(given, expected) {
  const candidate = normaliseAnswer(given);
  if (!candidate) return false;
  return acceptedForms(expected).includes(candidate);
}

function lookup(record, number) {
  if (!record || typeof record !== "object") return undefined;
  if (record[number] !== undefined) return record[number];
  const text = String(number);
  if (record[text] !== undefined) return record[text];
  return undefined;
}

export function collectAnswerKey(content) {
  if (!content || typeof content !== "object") return null;
  if (content.answerKey && typeof content.answerKey === "object" && !Array.isArray(content.answerKey)) {
    return content.answerKey;
  }
  const key = {};
  const parts = Array.isArray(content.parts) ? content.parts : [];
  for (const part of parts) {
    for (const group of part.groups || []) {
      for (const question of group.questions || []) {
        const answer = question.answer !== undefined ? question.answer : question.answers;
        if (answer !== undefined && answer !== null && String(answer).trim() !== "") {
          key[question.number] = answer;
        }
      }
    }
  }
  return Object.keys(key).length ? key : null;
}

function keyIsUsable(answerKey) {
  if (!answerKey || typeof answerKey !== "object" || Array.isArray(answerKey)) return false;
  return Object.values(answerKey).some((value) => value !== undefined && value !== null && String(value).trim() !== "");
}

export function scorePaper(moduleKey, answers, answerKey) {
  const blank = {
    moduleKey,
    marked: false,
    total: QUESTION_COUNT,
    raw: null,
    band: null,
    wrongAnswers: [],
  };
  if (moduleKey !== "listening" && moduleKey !== "reading") return blank;
  if (!keyIsUsable(answerKey)) return blank;

  let raw = 0;
  const wrongAnswers = [];
  for (let n = 1; n <= QUESTION_COUNT; n += 1) {
    const expected = lookup(answerKey, n);
    if (expected === undefined || expected === null || String(expected).trim() === "") continue;
    const given = lookup(answers, n);
    if (answersMatch(given, expected)) {
      raw += 1;
    } else {
      wrongAnswers.push({
        number: n,
        given: String(given ?? "").trim(),
        expected: Array.isArray(expected) ? expected.join(" / ") : String(expected).trim(),
      });
    }
  }
  return {
    moduleKey,
    marked: true,
    total: QUESTION_COUNT,
    raw,
    band: rawToBand(moduleKey, raw),
    wrongAnswers,
  };
}
