import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BOOK_MIN,
  BOOK_MAX,
  SETS_PER_BOOK,
  CAMBRIDGE_BOOKS,
  MODULE_ORDER,
  MODULES,
  getBook,
  getTestSet,
  loadTestSetContent,
} from "../data/catalog.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// 1. Verify Cambridge 1 to 21 catalog structure (21 books * 4 sets = 84 sets)
assert.equal(BOOK_MIN, 1);
assert.equal(BOOK_MAX, 21);
assert.equal(SETS_PER_BOOK, 4);
assert.equal(CAMBRIDGE_BOOKS.length, 21, "Should list Cambridge 1 through 21");

let totalSets = 0;
for (let b = 1; b <= 21; b++) {
  const book = getBook(b);
  assert.ok(book, `Cambridge ${b} must exist`);
  assert.equal(book.title, `Cambridge IELTS ${b}`);
  assert.equal(book.sets.length, 4, `Cambridge ${b} must have 4 sets`);
  for (let s = 1; s <= 4; s++) {
    const set = getTestSet(b, s);
    assert.ok(set, `Cambridge ${b} Test ${s} must exist`);
    assert.equal(set.hasContent, false, "Contents should be blank initially");
    assert.equal(set.contentPath, `./data/tests/cambridge-${b}/test-${s}.json`);
    assert.equal(await loadTestSetContent(b, s), null);
    totalSets += 1;
  }
}
assert.equal(totalSets, 84, "Total sets must equal 84");

// 2. Verify all 4 IELTS modules exist
assert.deepEqual(MODULE_ORDER, ["listening", "reading", "writing", "speaking"]);
for (const key of MODULE_ORDER) {
  assert.ok(MODULES[key], `Module ${key} must be defined`);
  assert.ok(MODULES[key].parts.length >= 2, `Module ${key} must have parts`);
}

// 3. Verify relative paths in index.html so reverse-proxying under /ielts/ works
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
assert.match(html, /href="\.\/assets\/css\/style\.css/);
assert.match(html, /src="\.\/assets\/js\/app\.mjs/);
assert.ok(!/href="\/assets\//.test(html), "Must not use root-absolute /assets/ href");
assert.ok(!/src="\/assets\//.test(html), "Must not use root-absolute /assets/ src");

// 4. Verify parallel Mode 1 (3-level nested catalogue) & Mode 2 (4 type tabs + list below) and CSP cleanliness
const appJs = fs.readFileSync(path.join(ROOT, "assets", "js", "app.mjs"), "utf8");
assert.match(appJs, /Show by Catalogue/, "Main page must include Show by Catalogue mode");
assert.match(appJs, /Show by Type/, "Main page must include Show by Type mode");
assert.match(appJs, /toggle-tree-book/, "Mode 1 must expand 1st-level catalogue (Cambridge 1-21)");
assert.match(appJs, /toggle-tree-set/, "Mode 1 must expand 2nd-level catalogue (Test 1-4) into 3rd-level modules");
assert.match(appJs, /select-type-tab/, "Mode 2 must provide 4 type tabs (Listening, Reading, Writing, Speaking)");
assert.match(appJs, /type-below-panel/, "Mode 2 must render the selected type list below the 4 tabs");
assert.match(appJs, /pagination-bar/, "Lists must include bottom pagination controls");
assert.ok(!/style="/.test(html), "index.html should be free of inline styles");
assert.ok(!/style="/.test(appJs), "app.mjs should be free of inline styles");

// 5. Reading UI module: sample content renders accordion questions, radios, inputs and selects
const readingJs = fs.readFileSync(path.join(ROOT, "assets", "js", "reading.mjs"), "utf8");
assert.ok(!/style="/.test(readingJs), "reading.mjs should be free of inline styles");
const { renderReadingWorkspaceHtml, renderReadingQuestionsHtml } = await import(
  "../assets/js/reading.mjs"
);
const sample = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "tests", "sample", "reading.json"), "utf8")
);
assert.equal(sample.parts.length, 3, "Sample reading must define 3 parts");
const exam = {
  content: sample,
  passageCache: {},
  answers: { 2: "NOT GIVEN" },
  flagged: new Set([3]),
  currentQuestion: 1,
};
const part1 = MODULES.reading.parts[0];
const workspace = renderReadingWorkspaceHtml(exam, part1);
assert.match(workspace, /id="highlightable-content"/, "Reading must expose the highlightable passage");
assert.match(workspace, /Bees in the City/, "Reading must render the passage title");
for (let q = 1; q <= 13; q++) {
  assert.match(workspace, new RegExp(`id="q-slot-${q}"`), `Question ${q} card missing`);
}
assert.match(workspace, /type="radio"[^>]*value="TRUE"/, "T/F/NG radios expected for open question 1");
const part1Q = renderReadingQuestionsHtml({ ...exam, currentQuestion: 6 }, part1);
assert.match(part1Q, /type="text"[^>]*data-q-input="6"/, "Gap-fill input expected for open question 6");
const part1MCQ = renderReadingQuestionsHtml({ ...exam, currentQuestion: 10 }, part1);
assert.match(part1MCQ, /type="radio"[^>]*value="B"/, "Multiple-choice radios expected for question 10");
const part3 = MODULES.reading.parts[2];
const part3Q = renderReadingQuestionsHtml({ ...exam, currentQuestion: 27 }, part3);
assert.match(part3Q, /<select[^>]*data-q-input="27"/, "Select control expected for question 27");
assert.match(part3Q, /id="q-slot-40"/, "Questions without content must still render a generic slot");
const blank = renderReadingWorkspaceHtml({ ...exam, content: null }, part1);
assert.match(blank, /id="q-slot-13"/, "Reading without content must still render question slots");

console.log("PASS  Cambridge 1-21 catalog (84 blank sets), modules, relative paths & CSP checks");
