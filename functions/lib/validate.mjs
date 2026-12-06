export const MODULES = ["listening", "reading", "writing", "speaking"];
export const MAX_JSON_BYTES = 512 * 1024;
export const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
export const LIST_LIMIT = 500;

const SET_ID = /^(sample|c(?:[1-9]|1\d|2[0-1])-t[1-4])$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const AUDIO_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/webm",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/flac",
]);

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function isUuid(value) {
  return UUID.test(String(value || ""));
}

export function requireUuid(value) {
  const id = String(value || "").trim();
  if (!isUuid(id)) throw httpError(400, "id must be a UUID.");
  return id.toLowerCase();
}

export function requireTitle(value) {
  const title = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!title || title.length > 140 || /[\u0000-\u001f]/.test(title)) {
    throw httpError(400, "Title must be 1-140 characters.");
  }
  return title;
}

export function requireSetId(value) {
  const setId = String(value ?? "").trim();
  if (!SET_ID.test(setId)) throw httpError(400, "setId must look like c4-t1 or sample.");
  return setId;
}

export function requireModuleName(value) {
  const moduleName = String(value ?? "").trim().toLowerCase();
  if (!MODULES.includes(moduleName)) {
    throw httpError(400, "module must be listening, reading, writing, or speaking.");
  }
  return moduleName;
}

export function requireDocument(value, moduleName) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw httpError(400, "body must be a JSON object.");
  }
  const encoded = new TextEncoder().encode(JSON.stringify(value));
  if (encoded.byteLength > MAX_JSON_BYTES) throw httpError(413, "Document is too large.");
  if (typeof value.module === "string" && value.module !== moduleName) {
    throw httpError(400, "body.module does not match module.");
  }
  return value;
}

export function normalizeAudioType(value) {
  const base = String(value || "").split(";")[0].trim().toLowerCase();
  if (!AUDIO_TYPES.has(base)) return null;
  if (base === "audio/mp3") return "audio/mpeg";
  if (base === "audio/wave" || base === "audio/x-wav") return "audio/wav";
  return base;
}

export function requireAudio(bytes, contentType) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw httpError(400, "Recording body is empty.");
  }
  if (bytes.byteLength > MAX_AUDIO_BYTES) throw httpError(413, "Recording is too large.");
  const type = normalizeAudioType(contentType);
  if (!type) throw httpError(415, "Recording must be an audio file.");
  return { bytes, contentType: type };
}
