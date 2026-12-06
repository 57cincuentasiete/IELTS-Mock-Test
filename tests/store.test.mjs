import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA_SQL } from "../functions/lib/schema.mjs";
import { createMemoryStore } from "../functions/lib/memory-store.mjs";
import { createFileStore } from "../functions/lib/file-store.mjs";
import { createCloudflareStore } from "../functions/lib/cloudflare-store.mjs";
import { handleContentRequest } from "../functions/lib/http.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const schemaFile = fs.readFileSync(path.join(ROOT, "storage", "schema.sql"), "utf8");
assert.equal(schemaFile.trim(), SCHEMA_SQL.trim(), "storage/schema.sql must match the Function schema");

function request(method, pathname, { json, bytes, type, search } = {}) {
  const url = new URL(pathname, "http://127.0.0.1");
  if (search) {
    for (const [key, value] of Object.entries(search)) url.searchParams.set(key, value);
  }
  const headers = new Headers();
  let body;
  if (json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(json);
  } else if (bytes) {
    headers.set("content-type", type || "audio/webm");
    body = bytes;
  }
  return new Request(url, { method, headers, body });
}

async function jsonOf(response) {
  return { status: response.status, body: await response.json() };
}

const paper = {
  setId: "c4-t1",
  module: "listening",
  title: "Practice placeholder",
  body: { module: "listening", note: "Original placeholder, not a published paper.", parts: [] },
};

const store = createMemoryStore();

const created = await jsonOf(await handleContentRequest(request("POST", "/api/questions", { json: paper }), store));
assert.equal(created.status, 201);
assert.equal(created.body.title, "Practice placeholder");
assert.equal(created.body.body.note, paper.body.note);
const questionId = created.body.id;

const listed = await jsonOf(await handleContentRequest(request("GET", "/api/library"), store));
assert.equal(listed.status, 200);
assert.equal(listed.body.questions.length, 1);
assert.equal(listed.body.answers.length, 0);
assert.equal(listed.body.recordings.length, 0);
assert.equal(listed.body.questions[0].body, undefined, "Library list stays metadata only");

const again = {
  ...paper,
  title: "Newer placeholder",
  body: { module: "listening", note: "Second original placeholder." },
};
const second = await jsonOf(await handleContentRequest(request("POST", "/api/questions", { json: again }), store));
assert.equal(second.status, 201);
const full = await jsonOf(
  await handleContentRequest(
    request("GET", "/api/questions", { search: { setId: "c4-t1", module: "listening", full: "1" } }),
    store
  )
);
assert.equal(full.status, 200);
assert.equal(full.body.id, second.body.id, "full=1 returns the newest document");
assert.equal(full.body.body.note, "Second original placeholder.");

const replaced = await jsonOf(
  await handleContentRequest(
    request("PUT", `/api/questions/${questionId}`, {
      json: { ...paper, title: "Replaced placeholder" },
    }),
    store
  )
);
assert.equal(replaced.status, 200);
assert.equal(replaced.body.id, questionId);

const missingKey = await jsonOf(
  await handleContentRequest(
    request("GET", "/api/answers", { search: { setId: "sample", module: "reading", full: "1" } }),
    store
  )
);
assert.equal(missingKey.status, 404);

const answer = await jsonOf(
  await handleContentRequest(
    request("POST", "/api/answers", {
      json: {
        setId: "sample",
        module: "reading",
        title: "Practice key",
        body: { "1": ["city", "cities"] },
      },
    }),
    store
  )
);
assert.equal(answer.status, 201);
const answerGot = await jsonOf(await handleContentRequest(request("GET", `/api/answers/${answer.body.id}`), store));
assert.deepEqual(answerGot.body.body["1"], ["city", "cities"]);

const removed = await handleContentRequest(request("DELETE", `/api/answers/${answer.body.id}`), store);
assert.equal(removed.status, 204);
const gone = await handleContentRequest(request("GET", `/api/answers/${answer.body.id}`), store);
assert.equal(gone.status, 404);

const badSet = await jsonOf(
  await handleContentRequest(
    request("POST", "/api/questions", { json: { ...paper, setId: "../secret" } }),
    store
  )
);
assert.equal(badSet.status, 400);

const badModule = await jsonOf(
  await handleContentRequest(
    request("POST", "/ielts/api/questions", { json: { ...paper, module: "grammar" } }),
    store
  )
);
assert.equal(badModule.status, 400);

const tone = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x02, 0x03, 0x04]);
const uploaded = await jsonOf(
  await handleContentRequest(
    request("POST", "/api/recordings", {
      bytes: tone,
      type: "audio/webm",
      search: { setId: "sample", module: "listening", title: "Tone" },
    }),
    store
  )
);
assert.equal(uploaded.status, 201);
const audio = await handleContentRequest(request("GET", `/api/recordings/${uploaded.body.id}`), store);
assert.equal(audio.status, 200);
assert.equal(audio.headers.get("content-type"), "audio/webm");
assert.deepEqual(new Uint8Array(await audio.arrayBuffer()), tone);

const notAudio = await jsonOf(
  await handleContentRequest(
    request("POST", "/api/recordings", {
      bytes: tone,
      type: "text/plain",
      search: { setId: "sample", module: "listening", title: "Notes" },
    }),
    store
  )
);
assert.equal(notAudio.status, 415);

const proxied = await jsonOf(await handleContentRequest(request("GET", "/ielts/api/library"), store));
assert.equal(proxied.status, 200);
assert.equal(proxied.body.recordings.length, 1);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ielts-store-"));
try {
  const files = createFileStore(dir);
  const saved = await jsonOf(await handleContentRequest(request("POST", "/api/questions", { json: paper }), files));
  assert.equal(saved.status, 201);
  const reloaded = createFileStore(dir);
  const fromDisk = await jsonOf(await handleContentRequest(request("GET", `/api/questions/${saved.body.id}`), reloaded));
  assert.equal(fromDisk.status, 200);
  assert.equal(fromDisk.body.body.note, paper.body.note);
  const clip = await jsonOf(
    await handleContentRequest(
      request("POST", "/api/recordings", {
        bytes: tone,
        search: { setId: "c21-t4", module: "speaking", title: "Clip" },
      }),
      reloaded
    )
  );
  assert.equal(clip.status, 201);
  const played = await handleContentRequest(request("GET", `/api/recordings/${clip.body.id}`), reloaded);
  assert.deepEqual(new Uint8Array(await played.arrayBuffer()), tone);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

const unconfigured = createCloudflareStore({});
const unavailable = await jsonOf(await handleContentRequest(request("GET", "/api/library"), unconfigured));
assert.equal(unavailable.status, 503);
assert.match(unavailable.body.error, /CONTENT_DB/);
assert.match(unavailable.body.error, /RECORDINGS/);

console.log("PASS  content store API (questions, answers, recordings)");
