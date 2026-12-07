import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFileStore } from "../functions/lib/file-store.mjs";
import { createFileAiStore } from "../functions/lib/ai-store.mjs";
import { handleAiRequest } from "../functions/lib/ai.mjs";
import { apiPathname, handleContentRequest } from "../functions/lib/http.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8788);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".ico": "image/x-icon",
};

function securityHeaders() {
  const headers = {};
  const text = fs.readFileSync(path.join(ROOT, "_headers"), "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("/")) continue;
    const splitAt = trimmed.indexOf(":");
    if (splitAt === -1) continue;
    headers[trimmed.slice(0, splitAt).trim()] = trimmed.slice(splitAt + 1).trim();
  }
  return headers;
}

const SECURITY = securityHeaders();
const contentStore = createFileStore(path.join(ROOT, ".data", "library"));
const aiStore = createFileAiStore(path.join(ROOT, ".data", "library"));

function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function send(res, response) {
  const headers = { ...SECURITY };
  response.headers.forEach((value, key) => {
    headers[key] = value;
  });
  const body = Buffer.from(await response.arrayBuffer());
  res.writeHead(response.status, headers);
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === "/api" || pathname.startsWith("/api/") || pathname === "/ielts/api" || pathname.startsWith("/ielts/api/")) {
    try {
      const raw = await readRaw(req);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value == null) continue;
        if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
        else headers.set(key, String(value));
      }
      for (const key of ["host", "content-length", "connection", "transfer-encoding", "keep-alive"]) {
        headers.delete(key);
      }
      const request = new Request(url, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : new Uint8Array(raw),
      });
      const apiPath = apiPathname(url);
      const response =
        apiPath.startsWith("/api/ai/") || apiPath === "/api/writing/score"
          ? await handleAiRequest(request, aiStore, process.env)
          : await handleContentRequest(request, contentStore);
      await send(res, response);
    } catch (err) {
      console.error(JSON.stringify({ event: "dev_api", message: String(err && err.message) }));
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY });
      res.end("Storage failed");
    }
    return;
  }
  let rel = pathname;
  if (rel === "/" || rel.endsWith("/")) rel += "index.html";
  const filePath = path.resolve(ROOT, "." + rel);
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY });
    res.end("Not found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    ...SECURITY,
  });
  res.end(fs.readFileSync(filePath));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`IELTS Mock Test dev server: http://127.0.0.1:${PORT}/`);
});
