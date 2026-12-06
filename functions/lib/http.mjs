import { answerMeta, questionMeta, recordingMeta } from "./shape.mjs";
import {
  LIST_LIMIT,
  MAX_JSON_BYTES,
  httpError,
  requireAudio,
  requireDocument,
  requireModuleName,
  requireSetId,
  requireTitle,
  requireUuid,
} from "./validate.mjs";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

export function apiPathname(url) {
  let path = url.pathname || "/";
  if (path === "/ielts") path = "/";
  else if (path.startsWith("/ielts/")) path = path.slice("/ielts".length) || "/";
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function notFound() {
  return json({ error: "Not found" }, 404);
}

function take(items, meta) {
  return items
    .slice()
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, LIST_LIMIT)
    .map(meta);
}

async function readDocument(request, moduleName) {
  const type = String(request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type && type !== "application/json") throw httpError(415, "Send JSON as application/json.");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
    throw httpError(413, "Document is too large.");
  }
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw httpError(400, "Document must be JSON.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw httpError(400, "Document must be a JSON object.");
  }
  const setId = requireSetId(payload.setId);
  const module = requireModuleName(payload.module);
  const title = requireTitle(payload.title);
  const body = requireDocument(payload.body, module);
  if (moduleName && module !== moduleName) throw httpError(400, "module does not match the URL.");
  return { setId, module, title, body };
}

function filtered(items, url) {
  const setId = url.searchParams.get("setId");
  const moduleName = url.searchParams.get("module");
  return items.filter((item) => {
    if (setId && item.setId !== setId) return false;
    if (moduleName && item.module !== moduleName) return false;
    return true;
  });
}

async function documentCollection(request, url, store, kind) {
  const method = request.method.toUpperCase();
  const list = kind === "questions" ? () => store.listQuestions() : () => store.listAnswers();
  const find = kind === "questions" ? store.findQuestion.bind(store) : store.findAnswer.bind(store);
  const get = kind === "questions" ? store.getQuestion.bind(store) : store.getAnswer.bind(store);
  const put = kind === "questions" ? store.putQuestion.bind(store) : store.putAnswer.bind(store);
  const remove = kind === "questions" ? store.deleteQuestion.bind(store) : store.deleteAnswer.bind(store);
  const meta = kind === "questions" ? questionMeta : answerMeta;
  const id = url.pathnameId;

  if (!id && method === "GET") {
    const full = url.searchParams.get("full") === "1";
    const setId = url.searchParams.get("setId");
    const moduleName = url.searchParams.get("module");
    if (full) {
      if (!setId || !moduleName) throw httpError(400, "full=1 requires setId and module.");
      const record = await find(requireSetId(setId), requireModuleName(moduleName));
      if (!record) return notFound();
      return json(record);
    }
    const items = filtered(await list(), url);
    return json({ [kind]: take(items, meta) });
  }

  if (!id && method === "POST") {
    const fields = await readDocument(request);
    const saved = await put(fields);
    return json(saved, 201);
  }

  if (id && method === "GET") {
    const record = await get(requireUuid(id));
    if (!record) return notFound();
    return json(record);
  }

  if (id && method === "PUT") {
    const fields = await readDocument(request);
    const saved = await put({ ...fields, id: requireUuid(id) });
    return json(saved);
  }

  if (id && method === "DELETE") {
    const removed = await remove(requireUuid(id));
    if (!removed) return notFound();
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }

  return json({ error: "Method not allowed" }, 405);
}

async function recordings(request, url, store) {
  const method = request.method.toUpperCase();
  const id = url.pathnameId;

  if (!id && method === "GET") {
    const items = filtered(await store.listRecordings(), url);
    return json({ recordings: take(items, recordingMeta) });
  }

  if (!id && method === "POST") {
    const setId = requireSetId(url.searchParams.get("setId"));
    const moduleName = requireModuleName(url.searchParams.get("module"));
    const title = requireTitle(url.searchParams.get("title"));
    const audio = requireAudio(new Uint8Array(await request.arrayBuffer()), request.headers.get("content-type"));
    const saved = await store.putRecording({
      setId,
      module: moduleName,
      title,
      contentType: audio.contentType,
      bytes: audio.bytes,
    });
    return json(recordingMeta(saved), 201);
  }

  if (id && method === "GET") {
    const record = await store.getRecording(requireUuid(id));
    if (!record || !record.bytes) return notFound();
    return new Response(record.bytes, {
      status: 200,
      headers: {
        "content-type": record.contentType || "application/octet-stream",
        "content-length": String(record.bytes.byteLength),
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  if (id && method === "DELETE") {
    const removed = await store.deleteRecording(requireUuid(id));
    if (!removed) return notFound();
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }

  return json({ error: "Method not allowed" }, 405);
}

function splitResource(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "api") return null;
  return { name: parts[1] || "", id: parts[2] || "", extra: parts.length > 3 };
}

export async function handleContentRequest(request, store) {
  const url = new URL(request.url);
  const pathname = apiPathname(url);
  const resource = splitResource(pathname);
  try {
    if (!resource || resource.extra) return notFound();
    if (resource.name === "library" && !resource.id && request.method.toUpperCase() === "GET") {
      const [questions, answers, recordingsList] = await Promise.all([
        store.listQuestions(),
        store.listAnswers(),
        store.listRecordings(),
      ]);
      return json({
        questions: take(questions, questionMeta),
        answers: take(answers, answerMeta),
        recordings: take(recordingsList, recordingMeta),
      });
    }
    const routed = new URL(url.href);
    routed.pathnameId = resource.id;
    if (resource.name === "questions" || resource.name === "answers") {
      return await documentCollection(request, routed, store, resource.name);
    }
    if (resource.name === "recordings") return await recordings(request, routed, store);
    return notFound();
  } catch (err) {
    const status = Number(err && err.status) || 500;
    if (status === 500) {
      console.error(JSON.stringify({ event: "content_api", message: String(err && err.message) }));
    }
    const message = status === 500 ? "Storage failed" : String((err && err.message) || "Bad request");
    return json({ error: message }, status);
  }
}
