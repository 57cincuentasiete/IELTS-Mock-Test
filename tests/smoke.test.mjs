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

// 1. Verify Cambridge 4 to 21 catalog structure (18 books * 4 sets = 72 sets)
assert.equal(BOOK_MIN, 4);
assert.equal(BOOK_MAX, 21);
assert.equal(SETS_PER_BOOK, 4);
assert.equal(CAMBRIDGE_BOOKS.length, 18, "Should list Cambridge 4 through 21");
assert.equal(getBook(1), null);
assert.equal(getBook(2), null);
assert.equal(getBook(3), null);
assert.equal(getTestSet(1, 1), null);

let totalSets = 0;
for (let b = 4; b <= 21; b++) {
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
assert.equal(totalSets, 72, "Total sets must equal 72");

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
assert.match(appJs, /data-action="toggle-sequence"/, "Board pager must include a sequence control");
assert.match(appJs, /ielts-board-sequence/, "Sequence choice must be stored for the session");
assert.match(appJs, /sessionStorage/, "Sequence choice must be remembered for the session");
assert.match(appJs, /"Ascending"/, "Ascending order is labelled Ascending");
assert.match(appJs, /"Descending"/, "Descending order is labelled Descending");
assert.ok(!/style="/.test(html), "index.html should be free of inline styles");
assert.ok(!/style="/.test(appJs), "app.mjs should be free of inline styles");

// 5. Reading UI module: sample content renders accordion questions, radios, inputs and selects
const readingJs = fs.readFileSync(path.join(ROOT, "assets", "js", "reading.mjs"), "utf8");
assert.ok(!/style="/.test(readingJs), "reading.mjs should be free of inline styles");
const { renderReadingWorkspaceHtml, renderReadingQuestionsHtml, renderReadingRoomHtml } = await import(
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
assert.match(workspace, /split-handle/, "Reading must let the candidate resize the passage and the questions");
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
assert.match(part3Q, /type="radio"[^>]*data-q-input="27"/, "Radio choice control expected for question 27");
assert.match(part3Q, /id="q-slot-40"/, "Questions without content must still render a generic slot");
const blank = renderReadingWorkspaceHtml({ ...exam, content: null }, part1);
assert.match(blank, /id="q-slot-13"/, "Reading without content must still render question slots");
const readingRoom = renderReadingRoomHtml({
  exam: { ...exam, partIndex: 1 },
  part: part1,
  parts: MODULES.reading.parts,
  candidateName: "Sample",
  backHash: "#board/catalogue",
});
assert.match(readingRoom, /class="gel-top"/, "Reading uses the pink bar");
assert.match(readingRoom, /Read the text below and answer questions 1 - 13\./);
assert.match(readingRoom, /gel-reading-split/);
assert.match(readingRoom, /Bees in the City/);
assert.ok(!/q-card/.test(readingRoom), "Reading questions are a list, not accordion cards");
assert.ok(!/style="/.test(readingRoom), "Reading room stays free of inline styles");

// 6. Preparation screen and Listening / Writing / Speaking rooms
const prepJs = fs.readFileSync(path.join(ROOT, "assets", "js", "prep.mjs"), "utf8");
const listeningJs = fs.readFileSync(path.join(ROOT, "assets", "js", "listening.mjs"), "utf8");
const writingJs = fs.readFileSync(path.join(ROOT, "assets", "js", "writing.mjs"), "utf8");
const speakingJs = fs.readFileSync(path.join(ROOT, "assets", "js", "speaking.mjs"), "utf8");
const splitJs = fs.readFileSync(path.join(ROOT, "assets", "js", "split.mjs"), "utf8");
for (const source of [prepJs, listeningJs, writingJs, speakingJs, splitJs]) {
  assert.ok(!/style="/.test(source), "New modules must stay free of inline style attributes");
}
assert.match(appJs, /#prep\//, "Start links must open the preparation screen");
assert.ok(!/#demo\//.test(appJs), "Demo pages are removed");
assert.ok(!/Practice sample/.test(appJs), "The practice sample row is removed");
assert.match(html, /Test preparation/, "Help must describe the preparation screen");

const { renderPrepHtml } = await import("../assets/js/prep.mjs");
const { renderListeningWorkspaceHtml, renderListeningRoomHtml } = await import("../assets/js/listening.mjs");
const { renderWritingWorkspaceHtml, renderWritingRoomHtml } = await import("../assets/js/writing.mjs");
const { renderSpeakingWorkspaceHtml, renderSpeakingRoomHtml } = await import("../assets/js/speaking.mjs");

const listeningSample = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "tests", "sample", "listening.json"), "utf8")
);
const writingSample = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "tests", "sample", "writing.json"), "utf8")
);
const speakingSample = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "tests", "sample", "speaking.json"), "utf8")
);
assert.equal(listeningSample.module, "listening");
assert.equal(listeningSample.parts.length, 4);
assert.equal(writingSample.tasks.length, 2);
assert.equal(speakingSample.parts.length, 3);

const prepHtml = renderPrepHtml({
  set: { fullTitle: "Cambridge IELTS 1 — Test 1" },
  mod: MODULES.listening,
  moduleKey: "listening",
  startHash: "#exam/1/1/listening",
  backHash: "#set/1/1",
});
assert.match(prepHtml, /Headphone check/, "Listening preparation must include a headphone check");
assert.match(prepHtml, /id="prep-confirm"/, "Preparation must ask for confirmation before start");
assert.match(prepHtml, /data-start="#exam\/1\/1\/listening"/);

const speakPrep = renderPrepHtml({
  set: { fullTitle: "Cambridge IELTS 1 — Test 1" },
  mod: MODULES.speaking,
  moduleKey: "speaking",
  startHash: "#exam/1/1/speaking",
  backHash: "#set/1/1",
});
assert.match(speakPrep, /Microphone check/);

const listeningExam = {
  content: listeningSample,
  answers: {},
  flagged: new Set(),
  currentQuestion: 1,
};
const listeningHtml = renderListeningWorkspaceHtml(listeningExam, MODULES.listening.parts[1]);
assert.match(listeningHtml, /listening-map\.svg/, "Listening part 2 must show the map");
assert.match(listeningHtml, /id="q-slot-11"/);
assert.match(listeningHtml, /type="radio"[^>]*data-q-input="11"/, "Listening matching choices use radio buttons on the paper");
assert.ok(!/q-card/.test(listeningHtml), "Listening uses the question paper, not reading accordion cards");
const listeningPart1 = renderListeningWorkspaceHtml(listeningExam, MODULES.listening.parts[0]);
assert.match(listeningPart1, /class="answer answer-input"/, "Listening gaps are inline text answers");
assert.match(listeningPart1, /placeholder="7"/, "Listening gap inputs show the question number inside the blank");
assert.match(listeningPart1, /<strong>ONE WORD AND\/OR A NUMBER<\/strong>/, "Word-limit directives are bolded");
assert.match(listeningPart1, /type="radio"/, "Listening multiple choice uses radios");
assert.match(listeningPart1, /class="gel-part-card"/, "Listening part sits in a bordered card");
assert.match(listeningPart1, /class="gel-grid"/, "Listening questions use two columns");
assert.match(listeningPart1, /Questions 1 - 6/);
assert.match(listeningPart1, /Choose the correct answer\./);
assert.match(listeningPart1, /Listen and answer questions 1 - 10\./);
assert.ok(!/style="/.test(listeningPart1), "Listening markup stays free of inline styles");
const prefixedMcqExam = {
  content: {
    module: "listening",
    parts: [
      {
        index: 1,
        groups: [
          {
            type: "mcq",
            heading: "Questions 1–2",
            instruction: "Choose the correct answer.",
            questions: [
              { number: 1, text: "First item", options: ["A travel expenses", "B meals", "C lodging"] },
            ],
          },
        ],
      },
    ],
  },
  answers: {},
  flagged: new Set(),
  currentQuestion: 1,
};
const prefixedMcqHtml = renderListeningWorkspaceHtml(prefixedMcqExam, MODULES.listening.parts[0]);
assert.match(prefixedMcqHtml, /value="A"[^>]*>\s*<span class="gel-choice-text">travel expenses<\/span>/);
assert.match(prefixedMcqHtml, /value="B"[^>]*>\s*<span class="gel-choice-text">meals<\/span>/);
assert.match(prefixedMcqHtml, /gel-qnum current/);
const multiSelectExam = {
  content: {
    module: "listening",
    parts: [
      {
        index: 3,
        groups: [
          {
            type: "select",
            heading: "Questions 21 and 22",
            instruction: "Choose TWO letters, A–E.",
            options: ["A local problems", "B broad focus", "C practical solutions", "D issues", "E policy"],
            questions: [
              { number: 21, text: "First feature (21 & 22 in either order)" },
              { number: 22, text: "Second feature (21 & 22 in either order)" },
            ],
          },
        ],
      },
    ],
  },
  answers: { 21: "B", 22: "D" },
  flagged: new Set(),
  currentQuestion: 21,
};
const multiHtml = renderListeningWorkspaceHtml(multiSelectExam, MODULES.listening.parts[2]);
assert.match(multiHtml, /data-multi-questions="21,22"/);
assert.match(multiHtml, /data-multi-max="2"/);
assert.match(multiHtml, /type="checkbox"[^>]*value="B"[^>]*checked/);
assert.match(multiHtml, /type="checkbox"[^>]*value="A"[^>]*disabled/);
const sheetExam = {
  content: {
    module: "listening",
    parts: [
      {
        index: 1,
        groups: [
          {
            type: "table",
            heading: "Questions 1–2",
            instruction: "Complete the table below.",
            table: {
              title: "Course Table",
              headers: ["Course", "Notes"],
              rows: [["Level 1", "max [[1]] people"], ["Level 2", "bring a [[2]]"]],
            },
            questions: [{ number: 1 }, { number: 2 }],
          },
          {
            type: "flowchart",
            heading: "Questions 3–4",
            instruction: "Complete the flow-chart below.",
            flowchart: {
              title: "Steps",
              steps: ["Start with [[3]]", "Finish with [[4]]"],
            },
            questions: [{ number: 3 }, { number: 4 }],
          },
        ],
      },
    ],
  },
  answers: {},
  flagged: new Set(),
  currentQuestion: 1,
};
const sheetHtml = renderListeningWorkspaceHtml(sheetExam, MODULES.listening.parts[0]);
assert.match(sheetHtml, /class="gel-sheet-table"/);
assert.match(sheetHtml, /placeholder="1"/);
assert.match(sheetHtml, /class="gel-flowchart"/);
assert.match(sheetHtml, /placeholder="4"/);
assert.ok(!/style="/.test(sheetHtml), "Sheet and flow-chart markup stays free of inline styles");
assert.match(listeningHtml, /Practice script/);
const listeningTail = renderListeningWorkspaceHtml(listeningExam, MODULES.listening.parts[3]);
assert.match(listeningTail, /id="q-slot-40"/);
const listeningRoom = renderListeningRoomHtml({
  exam: { ...listeningExam, partIndex: 1, answers: { 11: "A" } },
  part: MODULES.listening.parts[0],
  parts: MODULES.listening.parts,
  candidateName: "Sample",
  backHash: "#board/catalogue",
});
assert.match(listeningRoom, /class="gel-footer"/, "Listening shows the bottom part bar");
assert.match(listeningRoom, /gel-footer-num current/);
assert.match(listeningRoom, /0 of 10/);
assert.match(listeningRoom, /1 of 10/);
assert.match(listeningRoom, /data-action="prev-question"/);
assert.match(listeningRoom, /data-action="next-question"/);
assert.ok(!/style="/.test(listeningRoom), "Listening room stays free of inline styles");

const writingHtml = renderWritingWorkspaceHtml(
  { content: writingSample, answers: { 1: "one two" } },
  MODULES.writing.parts[0]
);
assert.match(writingHtml, /writing-task1\.svg/);
assert.match(writingHtml, /split-handle/, "Writing must let the candidate resize the task and the answer");
assert.match(writingHtml, /Word count: 2/);
const writingRoom = renderWritingRoomHtml({
  exam: { content: writingSample, answers: { 1: "one two" }, currentQuestion: 1, partIndex: 1 },
  part: MODULES.writing.parts[0],
  parts: MODULES.writing.parts,
  candidateName: "Sample",
  backHash: "#board/catalogue",
});
assert.match(writingRoom, /You should spend about 20 minutes on this task\. Write at least 150 words\./);
assert.match(writingRoom, /class="gel-top"/);
assert.match(writingRoom, /0 of 1/);
assert.ok(!/style="/.test(writingRoom), "Writing room stays free of inline styles");
const writingEmpty = renderWritingWorkspaceHtml({ content: null, answers: {} }, MODULES.writing.parts[1]);
assert.match(writingEmpty, /writing\.tasks/);

const speakingHtml = renderSpeakingWorkspaceHtml(
  { content: speakingSample, answers: {}, flagged: new Set(), currentQuestion: 2 },
  MODULES.speaking.parts[1]
);
assert.match(speakingHtml, /Describe a place where you like to read or study/);
assert.match(speakingHtml, /id="speak-prep-btn"/);
assert.match(speakingHtml, /Record answer/);
const speakingEmpty = renderSpeakingWorkspaceHtml(
  { content: null, answers: {} },
  MODULES.speaking.parts[0]
);
assert.match(speakingEmpty, /speaking\.parts/);
const speakingRoom = renderSpeakingRoomHtml({
  exam: { content: speakingSample, answers: {}, currentQuestion: 1, partIndex: 1 },
  part: MODULES.speaking.parts[0],
  parts: MODULES.speaking.parts,
  candidateName: "Sample",
  backHash: "#board/catalogue",
});
assert.match(speakingRoom, /class="gel-top"/);
assert.match(speakingRoom, /This part takes about 4 to 5 minutes\. Answer questions about yourself and familiar topics\./);
assert.match(speakingRoom, /0 of 1/);
assert.ok(!/style="/.test(speakingRoom), "Speaking room stays free of inline styles");

// 7. Resource library entrance and empty shelves (no stored materials)
const libraryJs = fs.readFileSync(path.join(ROOT, "assets", "js", "library.mjs"), "utf8");
assert.ok(!/style="/.test(libraryJs), "library.mjs should be free of inline styles");
const { renderLibraryEntranceHtml, renderLibraryHtml } = await import("../assets/js/library.mjs");
const entrance = renderLibraryEntranceHtml();
assert.match(entrance, /href="#library"/, "The board entrance must open the resource library");
assert.match(entrance, /Resource library/);
assert.match(entrance, /Questions, recordings, and answers/);
assert.ok(!/style="/.test(entrance), "Library entrance stays free of inline styles");
assert.ok(!/Cambridge/i.test(entrance), "The library entrance must not carry Cambridge IELTS text");
const libraryPage = renderLibraryHtml({ backHash: "#board/catalogue" });
assert.match(libraryPage, /Resource library/);
assert.match(libraryPage, /data-kind="questions"/);
assert.match(libraryPage, /data-kind="recordings"/);
assert.match(libraryPage, /data-kind="answers"/);
assert.match(libraryPage, /No questions yet\./);
assert.match(libraryPage, /No recordings yet\./);
assert.match(libraryPage, /No answers yet\./);
assert.match(libraryPage, /href="#board\/catalogue"/);
assert.ok(!/style="/.test(libraryPage), "Library page stays free of inline styles");
assert.ok(!/Cambridge/i.test(libraryPage), "The library page must not carry Cambridge IELTS text");
assert.match(appJs, /view: "library"/, "The router must open the resource library");
assert.match(appJs, /renderLibraryEntranceHtml\(\)/, "The main board must render the library entrance");
assert.match(appJs, /renderLibraryView\(\)/, "The library route must render the library page");
assert.match(html, /href="#library"/, "The shell must link to the resource library");

// 8. Finished attempts stay in the browser and the Test 1–4 list can show them.
const attemptsJs = fs.readFileSync(path.join(ROOT, "assets", "js", "attempts.mjs"), "utf8");
assert.ok(!/style="/.test(attemptsJs), "attempts.mjs should be free of inline styles");
const {
  ATTEMPT_STORAGE_KEY,
  attemptSummaryParts,
  formatBand,
  latestAttempt,
  loadAttempts,
  rememberFinish,
} = await import("../assets/js/attempts.mjs");

// 9. Exercise log: browser storage, time order, test order, and the empty state
const logJs = fs.readFileSync(path.join(ROOT, "assets", "js", "log.mjs"), "utf8");
assert.ok(!/style="/.test(logJs), "log.mjs should be free of inline styles");
assert.match(logJs, /Exercise Log/, "The log entrance must be labelled Exercise Log");
assert.match(appJs, /renderExerciseLogEntryHtml/, "The main board must show the exercise log entrance");
assert.match(appJs, /saveAttempt\(buildAttempt/, "Finishing a module must store an attempt");
assert.match(appJs, /view: "log"/, "The log must be a hash route");
assert.match(html, /Exercise Log/, "Help and footer must name the exercise log");
assert.ok(!/style="/.test(fs.readFileSync(path.join(ROOT, "assets", "css", "style.css"), "utf8")));

const {
  LOG_STORAGE_KEY,
  buildAttempt,
  loadAttempts: loadLogAttempts,
  saveAttempt,
  formatFinishTime,
  renderExerciseLogHtml,
  renderExerciseLogEntryHtml,
} = await import("../assets/js/log.mjs");

assert.match(renderExerciseLogEntryHtml(0), /href="#log"/);
assert.match(renderExerciseLogEntryHtml(0), /No finishes yet/);
assert.match(renderExerciseLogEntryHtml(2), /2 finishes saved in this browser/);

const emptyLog = renderExerciseLogHtml({ attempts: [], mode: "time", backHash: "#board/catalogue" });
assert.match(emptyLog, /Nothing is finished yet/);
assert.match(emptyLog, /href="#log\/time"/);
assert.match(emptyLog, /href="#log\/test"/);
assert.match(emptyLog, /href="#board\/catalogue"/);
assert.ok(!/Finish time/.test(emptyLog), "The empty state has no finish table");
assert.ok(!/style="/.test(emptyLog), "Exercise log markup stays free of inline styles");
const emptyTestLog = renderExerciseLogHtml({ attempts: [], mode: "test", backHash: "#board/catalogue" });
assert.match(emptyTestLog, /Nothing is finished yet/);
assert.match(emptyTestLog, /aria-selected="true" class="parallel-mode-tab active" href="#log\/test"/);

const listeningFinish = buildAttempt(
  {
    bookNumber: 12,
    setNumber: 2,
    moduleKey: "listening",
    remainingSeconds: 10 * 60,
    content: { passage: "Bees in the City are not stored" },
    answers: { 1: "secret-answer" },
  },
  new Date("2026-12-06T15:14:00.000Z")
);
assert.equal(listeningFinish.timeSpentSeconds, 20 * 60);
assert.equal(listeningFinish.practiceLengthLabel, "30 min");
assert.equal(listeningFinish.band, null);
assert.equal(listeningFinish.title, "Cambridge IELTS 12 — Test 2");
const storedBlob = JSON.stringify(listeningFinish);
assert.ok(!storedBlob.includes("Bees"), "Attempts must not keep passage text");
assert.ok(!storedBlob.includes("secret-answer"), "Attempts must not keep answers");
assert.equal(
  buildAttempt({ bookNumber: 1, setNumber: 1, moduleKey: "listening", remainingSeconds: 0 }),
  null,
  "Books outside the catalogue are not logged"
);
assert.equal(
  buildAttempt({ bookNumber: 4, setNumber: 1, moduleKey: "writing", remainingSeconds: -5 }).timeSpentSeconds,
  60 * 60
);
assert.equal(
  buildAttempt({ bookNumber: 4, setNumber: 1, moduleKey: "writing", remainingSeconds: 999999 }).timeSpentSeconds,
  0
);

function memoryStorage(seed) {
  const data = new Map(seed || []);
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
  };
}

const zone = { locale: "en-US", timeZone: "America/Los_Angeles" };
assert.equal(formatBand(6.5), "6.5");
assert.equal(formatBand(7), "7.0");
assert.equal(formatBand(6.2), "");
assert.equal(formatBand(null), "");

const store = memoryStorage();
const first = rememberFinish(store, {
  bookNumber: 5,
  setNumber: 1,
  moduleKey: "listening",
  finishedAt: "2026-12-06T15:10:00.000Z",
  passage: "Bees in the City",
  answers: { 1: "TRUE" },
});
assert.equal(first.band, null);
assert.equal(first.finishedAt, "2026-12-06T15:10:00.000Z");
const raw = store.getItem(ATTEMPT_STORAGE_KEY);
assert.ok(!raw.includes("Bees"), "A finished attempt must not store question text");
assert.ok(!raw.includes("TRUE"), "A finished attempt must not store answers");
assert.ok(!raw.includes("passage"));

const later = rememberFinish(store, {
  bookNumber: 5,
  setNumber: 1,
  moduleKey: "listening",
  finishedAt: "2026-12-06T18:30:00.000Z",
  band: 7,
});
assert.equal(later.band, 7);
rememberFinish(store, {
  bookNumber: 5,
  setNumber: 1,
  moduleKey: "reading",
  finishedAt: "2026-12-06T19:00:00.000Z",
  band: 8,
});
assert.equal(rememberFinish(store, { bookNumber: 1, setNumber: 1, moduleKey: "listening", finishedAt: "2026-12-06T19:00:00.000Z" }), null);

const listeningLatest = latestAttempt(loadAttempts(store), {
  bookNumber: 5,
  setNumber: 1,
  moduleKey: "listening",
});
assert.equal(listeningLatest.finishedAt, "2026-12-06T18:30:00.000Z");
assert.equal(listeningLatest.band, 7);
const withBand = attemptSummaryParts(listeningLatest, zone);
assert.equal(withBand.finished, "Most recently finished Dec 6, 2026, 10:30 AM");
assert.equal(withBand.band, "Band 7.0");

const timeOnly = attemptSummaryParts(
  latestAttempt(
    [
      {
        bookNumber: 4,
        setNumber: 2,
        moduleKey: "writing",
        finishedAt: "2026-12-06T15:10:00.000Z",
        band: null,
      },
    ],
    { bookNumber: 4, setNumber: 2, moduleKey: "writing" }
  ),
  zone
);
assert.equal(timeOnly.finished, "Most recently finished Dec 6, 2026, 7:10 AM");
assert.equal(timeOnly.band, "");
assert.equal(attemptSummaryParts(null), null);

const broken = memoryStorage();
broken.setItem(ATTEMPT_STORAGE_KEY, "{not json");
assert.deepEqual(loadAttempts(broken), []);

const finishBlock = appJs.slice(appJs.indexOf('action === "finish-test"'), appJs.indexOf('action === "toggle-script"'));
assert.ok(finishBlock.indexOf("rememberFinish") > finishBlock.indexOf("window.confirm"), "Finish stores the attempt only after the candidate confirms");
assert.ok(finishBlock.indexOf("saveAttempt") > finishBlock.indexOf("window.confirm"), "The exercise log is written only after the candidate confirms");
assert.match(appJs, /type-below-test-meta/, "Test 1–4 lines show the latest finish");
assert.match(appJs, /type-below-start/, "Start stays beside each test");
assert.match(appJs, /attempt-band/, "A stored IELTS band is shown beside the finish time");

assert.deepEqual(loadLogAttempts(memoryStorage()), []);
assert.deepEqual(loadLogAttempts(memoryStorage([[LOG_STORAGE_KEY, "{not json"]])), []);
assert.deepEqual(loadLogAttempts(memoryStorage([[LOG_STORAGE_KEY, "{\"a\":1}"]])), []);

const logStore = memoryStorage();
const older = {
  id: "older",
  bookNumber: 15,
  setNumber: 1,
  moduleKey: "reading",
  finishedAt: "2026-12-06T15:00:00.000Z",
  practiceLengthSeconds: 3600,
  practiceLengthLabel: "60 min",
  timeSpentSeconds: 600,
  band: null,
};
const newer = {
  id: "newer",
  bookNumber: 5,
  setNumber: 4,
  moduleKey: "listening",
  finishedAt: "2026-12-06T16:00:00.000Z",
  practiceLengthSeconds: 1800,
  practiceLengthLabel: "30 min",
  timeSpentSeconds: 20 * 60,
  band: null,
};
const mid = {
  id: "mid",
  bookNumber: 5,
  setNumber: 4,
  moduleKey: "writing",
  finishedAt: "2026-12-06T16:30:00.000Z",
  practiceLengthSeconds: 3600,
  practiceLengthLabel: "60 min",
  timeSpentSeconds: 90,
  band: null,
};
assert.equal(saveAttempt(older, logStore).length, 1);
assert.equal(saveAttempt(newer, logStore).length, 2);
assert.equal(saveAttempt(mid, logStore).length, 3);
assert.equal(
  saveAttempt(
    { bookNumber: 2, setNumber: 1, moduleKey: "listening", finishedAt: "2026-12-06T17:00:00.000Z" },
    logStore
  ).length,
  3,
  "A removed book must not be stored"
);
assert.equal(loadLogAttempts(logStore).length, 3);

const timeHtml = renderExerciseLogHtml({
  attempts: loadLogAttempts(logStore),
  mode: "time",
  backHash: "#board/catalogue",
});
assert.match(timeHtml, /<th scope="col">Test<\/th>/);
assert.match(timeHtml, /<th scope="col">Finish time<\/th>/);
assert.match(timeHtml, /<th scope="col">Practice length<\/th>/);
assert.match(timeHtml, /<th scope="col">Time spent<\/th>/);
assert.match(timeHtml, /<th scope="col">Band<\/th>/);
assert.match(timeHtml, /Not scored/);
assert.match(timeHtml, /30 min/);
assert.match(timeHtml, /20 min/);
assert.match(timeHtml, /1 min 30 sec/);
assert.match(timeHtml, /Cambridge IELTS 5 — Test 4/);
assert.ok(!/style="/.test(timeHtml));
const stamp = formatFinishTime(mid.finishedAt);
assert.ok(!/[&<>]/.test(stamp), stamp);
assert.ok(timeHtml.includes(stamp), "Time order shows the finish time");
assert.ok(timeHtml.indexOf('data-attempt-id="mid"') < timeHtml.indexOf('data-attempt-id="newer"'));
assert.ok(timeHtml.indexOf('data-attempt-id="newer"') < timeHtml.indexOf('data-attempt-id="older"'));

const testHtml = renderExerciseLogHtml({
  attempts: loadLogAttempts(logStore),
  mode: "test",
  backHash: "#board/type/reading",
});
assert.match(testHtml, /aria-selected="true" class="parallel-mode-tab active" href="#log\/test"/);
assert.ok(!/<th scope="col">Test<\/th>/.test(testHtml), "Test order names the test once, above its records");
assert.ok(testHtml.indexOf("Cambridge IELTS 5") < testHtml.indexOf("Cambridge IELTS 15"));
const cambridgeFive = testHtml.slice(testHtml.indexOf("Cambridge IELTS 5"), testHtml.indexOf("Cambridge IELTS 15"));
assert.match(cambridgeFive, /Listening/);
assert.match(cambridgeFive, /Writing/);
assert.ok(cambridgeFive.indexOf('data-attempt-id="mid"') < cambridgeFive.indexOf('data-attempt-id="newer"'));
assert.match(testHtml, /href="#board\/type\/reading"/);
assert.ok(!testHtml.includes("secret-answer"));
assert.ok(!testHtml.includes("Bees in the City"));

// 9. Listening and Academic Reading are marked out of 40 and converted with the published tables.
const scoreJs = fs.readFileSync(path.join(ROOT, "assets", "js", "score.mjs"), "utf8");
const resultJs = fs.readFileSync(path.join(ROOT, "assets", "js", "result.mjs"), "utf8");
assert.ok(!/style="/.test(scoreJs), "score.mjs should be free of inline styles");
assert.ok(!/style="/.test(resultJs), "result.mjs should be free of inline styles");
assert.match(appJs, /#result\/\$\{exam\.bookNumber\}/, "Finish test opens a Listening or Reading result");
assert.match(appJs, /fixture-result/, "The original fixture has a result route");
assert.match(html, /Academic Reading band table/, "Help describes automatic Listening and Reading marking");
assert.match(appJs, /pagination-bar/, "The book-board pager stays in place");

const {
  QUESTION_COUNT,
  LISTENING_RAW_TO_BAND,
  ACADEMIC_READING_RAW_TO_BAND,
  rawToBand,
  answersMatch,
  collectAnswerKey,
  scorePaper,
} = await import("../assets/js/score.mjs");
const { renderResultHtml } = await import("../assets/js/result.mjs");

assert.equal(QUESTION_COUNT, 40);
function coversEveryRawScore(table) {
  const seen = new Array(QUESTION_COUNT + 1).fill(0);
  for (const row of table) {
    for (let n = row.min; n <= row.max; n += 1) seen[n] += 1;
  }
  for (let n = 0; n <= QUESTION_COUNT; n += 1) {
    assert.equal(seen[n], 1, `Raw score ${n} must map once`);
  }
}
coversEveryRawScore(LISTENING_RAW_TO_BAND);
coversEveryRawScore(ACADEMIC_READING_RAW_TO_BAND);

for (const [raw, band] of [
  [0, 0],
  [11, 4],
  [12, 4],
  [16, 5],
  [23, 6],
  [30, 7],
  [31, 7],
  [32, 7.5],
  [35, 8],
  [39, 9],
  [40, 9],
]) {
  assert.equal(rawToBand("listening", raw), band, `Listening raw ${raw}`);
}
for (const [raw, band] of [
  [4, 2.5],
  [10, 4],
  [15, 5],
  [23, 6],
  [26, 6],
  [27, 6.5],
  [30, 7],
  [32, 7],
  [33, 7.5],
  [39, 9],
]) {
  assert.equal(rawToBand("reading", raw), band, `Academic Reading raw ${raw}`);
}
assert.equal(rawToBand("listening", 10), 3.5);
assert.equal(rawToBand("reading", 10), 4);
assert.equal(rawToBand("listening", 15), 4.5);
assert.equal(rawToBand("reading", 15), 5);
assert.equal(rawToBand("listening", 26), 6.5);
assert.equal(rawToBand("reading", 26), 6);
assert.equal(rawToBand("listening", 41), null);
assert.equal(rawToBand("writing", 40), null);
assert.equal(scorePaper("writing", { 1: "essay" }, { 1: "essay" }).marked, false);
assert.equal(scorePaper("listening", {}, null).marked, false);
assert.equal(scorePaper("listening", {}, {}).raw, null);

assert.equal(answersMatch(" Lamp ", "lamp"), true);
assert.equal(answersMatch("navy", "blue / navy"), true);
assert.equal(answersMatch("rope", "(a) rope"), true);
assert.equal(answersMatch("the south", "(the) north / (the) south"), true);
assert.equal(answersMatch("north", "(the) north / (the) south"), true);
assert.equal(answersMatch("notgiven", "NOT GIVEN"), false);
assert.equal(answersMatch("green", "grey / gray"), false);
assert.equal(answersMatch("", "lamp"), false);

const fromQuestions = collectAnswerKey({
  parts: [
    {
      groups: [
        {
          questions: [
            { number: 4, answer: "pond" },
            { number: 5, answers: ["grey", "gray"] },
          ],
        },
      ],
    },
  ],
});
assert.equal(answersMatch("POND", fromQuestions[4]), true);
assert.equal(answersMatch("gray", fromQuestions[5]), true);
const oneMark = scorePaper("listening", { 4: "pond" }, fromQuestions);
assert.equal(oneMark.raw, 1);
assert.equal(oneMark.total, 40);
assert.equal(oneMark.band, 1);

const fixture = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "tests", "fixtures", "marking.json"), "utf8")
);
assert.match(fixture.note, /not taken from a published IELTS paper/);
assert.equal(Object.keys(fixture.listening.answerKey).length, 40);
assert.equal(Object.keys(fixture.reading.answerKey).length, 40);
const listeningMark = scorePaper("listening", fixture.listening.attempt, fixture.listening.answerKey);
const readingMark = scorePaper("reading", fixture.reading.attempt, fixture.reading.answerKey);
assert.equal(listeningMark.raw, 32);
assert.equal(listeningMark.total, 40);
assert.equal(listeningMark.band, 7.5);
assert.equal(readingMark.raw, 32);
assert.equal(readingMark.band, 7);
const listeningResult = renderResultHtml({
  moduleKey: "listening",
  moduleTitle: "Listening",
  paperTitle: fixture.title,
  result: listeningMark,
  backHash: "",
  boardHash: "#board/catalogue",
});
const readingResult = renderResultHtml({
  moduleKey: "reading",
  moduleTitle: "Reading",
  paperTitle: fixture.title,
  result: readingMark,
  backHash: "#set/4/1",
  boardHash: "#board/catalogue",
});
assert.match(listeningResult, /Raw score/);
assert.match(listeningResult, />32</);
assert.match(listeningResult, /\/ 40/);
assert.match(listeningResult, />7\.5</);
assert.match(listeningResult, /published IELTS Listening raw-score table/);
assert.match(readingResult, />7\.0</);
assert.match(readingResult, /published IELTS Academic Reading raw-score table/);
assert.ok(!/style="/.test(listeningResult), "Result screen stays free of inline styles");
assert.ok(!/lantern/.test(listeningResult), "The result screen does not reveal the answer key");
const unmarked = renderResultHtml({
  moduleKey: "listening",
  moduleTitle: "Listening",
  paperTitle: "Cambridge IELTS 4 — Test 1",
  result: scorePaper("listening", { 1: "lamp" }, null),
  backHash: "#set/4/1",
  boardHash: "#board/catalogue",
});
assert.match(unmarked, /no answer key/);
assert.ok(!/Raw score/.test(unmarked));
const noAttempt = renderResultHtml({
  moduleKey: "reading",
  moduleTitle: "Reading",
  paperTitle: "Cambridge IELTS 4 — Test 1",
  result: null,
  backHash: "#set/4/1",
  boardHash: "#board/catalogue",
});
assert.match(noAttempt, /no attempt to mark/);

// 10. Resource library populated shelves and stored module content loader
const populatedLibrary = renderLibraryHtml({
  backHash: "#board/catalogue",
  data: {
    questions: [{ id: "11111111-1111-4111-8111-111111111111", setId: "c4-t1", module: "reading", title: "Reading Paper", updatedAt: 1733500000000 }],
    recordings: [{ id: "22222222-2222-4222-8222-222222222222", setId: "c4-t1", module: "listening", title: "Part 1 Audio", byteSize: 4096, updatedAt: 1733500000000 }],
    answers: [{ id: "33333333-3333-4333-8333-333333333333", setId: "c4-t1", module: "reading", title: "Reading Key", updatedAt: 1733500000000 }],
  },
});
assert.match(populatedLibrary, /Reading Paper/);
assert.match(populatedLibrary, /<audio[^>]*src="\.\/api\/recordings\/22222222-2222-4222-8222-222222222222"/);
assert.match(populatedLibrary, /Reading Key/);
assert.ok(!/style="/.test(populatedLibrary), "Populated library must be free of inline styles");
assert.ok(!/Cambridge/i.test(populatedLibrary), "Populated library must not carry Cambridge text");

const { loadStoredModuleContent } = await import("../data/catalog.mjs");
const mockFetch = async (url) => {
  const u = String(url);
  if (u.startsWith("./api/questions?")) {
    return new Response(JSON.stringify({ body: { module: "listening", parts: [{ index: 1, groups: [] }] } }), { status: 200 });
  }
  if (u.startsWith("./api/answers?")) {
    return new Response(JSON.stringify({ body: { answerKey: { 1: "lamp" } } }), { status: 200 });
  }
  if (u.startsWith("./api/recordings?")) {
    return new Response(
      JSON.stringify({
        recordings: [
          { id: "44444444-4444-4444-8444-444444444444", title: "Part 2 Audio" },
          { id: "22222222-2222-4222-8222-222222222222", title: "Part 1 Audio" },
        ],
      }),
      { status: 200 }
    );
  }
  return new Response("Not found", { status: 404 });
};
const mergedListening = await loadStoredModuleContent("c4-t1", "listening", mockFetch);
assert.equal(mergedListening.module, "listening");
assert.equal(mergedListening.answerKey[1], "lamp");
assert.equal(mergedListening.audio, "./api/recordings/22222222-2222-4222-8222-222222222222");
assert.equal(mergedListening.audioTracks.length, 2);
assert.equal(mergedListening.audioTracks[1].url, "./api/recordings/44444444-4444-4444-8444-444444444444");
const missingStored = await loadStoredModuleContent("c4-t1", "reading", async () => new Response("Unavailable", { status: 503 }));
assert.equal(missingStored, null);

const splitFigureHtml = renderListeningWorkspaceHtml(
  {
    currentQuestion: 15,
    answers: {},
    content: {
      module: "listening",
      parts: [
        {
          index: 2,
          groups: [
            {
              heading: "Questions 15 - 16",
              type: "select",
              figure: "data:image/png;base64,iVBORw0KGgo=",
              figureAlt: "Site map",
              options: ["A", "B", "C"],
              questions: [
                { number: 15, text: "Reception" },
                { number: 16, text: "Cafe" },
              ],
            },
          ],
        },
      ],
    },
  },
  MODULES.listening.parts[1]
);
assert.match(splitFigureHtml, /class="gel-figure-split"/, "Listening group with figure should render two-column split");
assert.match(splitFigureHtml, /class="gel-figure-col"/, "Listening figure split should wrap image column");
assert.match(splitFigureHtml, /class="gel-figure-questions"/, "Listening figure split should wrap questions column");
assert.ok(!/style="/.test(splitFigureHtml), "Listening figure split stays free of inline styles");

const notesGroupHtml = renderListeningWorkspaceHtml(
  {
    currentQuestion: 31,
    answers: {},
    content: {
      module: "listening",
      parts: [
        {
          index: 4,
          groups: [
            {
              heading: "Questions 31 - 32",
              type: "notes",
              notes: {
                title: "Sample Notes",
                boxed: true,
                blocks: [
                  { heading: "Overview" },
                  { bullets: ["[[31]]", { text: "Main point", subbullets: ["detail [[32]]"] }] },
                ],
              },
              questions: [{ number: 31 }, { number: 32 }],
            },
          ],
        },
      ],
    },
  },
  MODULES.listening.parts[3]
);
assert.match(notesGroupHtml, /class="gel-notes-card gel-notes-boxed"/, "Boxed notes group should render bordered notes card");
assert.match(notesGroupHtml, /class="gel-notes-sublist"/, "Nested subbullets should render in notes card");
assert.match(notesGroupHtml, /data-q-input="32"/, "Inline blank inputs should render inside notes bullets");
assert.ok(!/style="/.test(notesGroupHtml), "Notes card stays free of inline styles");

const wordBoxHtml = renderReadingQuestionsHtml(
  {
    currentQuestion: 31,
    answers: {},
    content: {
      module: "reading",
      parts: [
        {
          index: 3,
          groups: [
            {
              heading: "Questions 31 - 32",
              type: "notes",
              notes: {
                title: "Sample Summary",
                boxed: false,
                blocks: [{ text: "Summary blank [[31]] and [[32]]." }],
                wordBox: ["A first option", "B second option"],
              },
              questions: [{ number: 31 }, { number: 32 }],
            },
          ],
        },
      ],
    },
  },
  MODULES.reading.parts[2]
);
assert.match(wordBoxHtml, /class="gel-word-box"/, "Summary with wordBox should render bordered word box");
assert.match(wordBoxHtml, /data-q-input="31"/, "Summary with wordBox should render inline blank inputs");
assert.ok(!/style="/.test(wordBoxHtml), "Summary wordBox stays free of inline styles");

console.log("PASS  Cambridge 4-21 catalog (72 blank sets), modules, relative paths & CSP checks");
