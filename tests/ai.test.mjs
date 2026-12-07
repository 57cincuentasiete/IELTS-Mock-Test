import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleAiRequest, maskApiKey, PRACTICE_DISCLAIMER } from "../functions/lib/ai.mjs";
import { createMemoryAiStore } from "../functions/lib/ai-store.mjs";
import { renderAiConfigEntranceHtml, renderAiConfigHtml } from "../assets/js/ai-config.mjs";
import { renderResultHtml } from "../assets/js/result.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function req(method, pathname, json) {
  return new Request(new URL(pathname, "http://127.0.0.1"), {
    method,
    headers: json !== undefined ? { "content-type": "application/json" } : {},
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
}

// 1. Blank defaults & masking
const aiStore = createMemoryAiStore();
let res = await handleAiRequest(req("GET", "/api/ai/config"), aiStore);
assert.equal(res.status, 200);
let body = await res.json();
assert.equal(body.hasApiKey, false);
assert.equal(body.maskedApiKey, "");
assert.equal(body.baseUrl, "");
assert.equal(body.retryPolicy, "default");
assert.deepEqual(body.models, []);
assert.equal(body.activeModelId, "");

// 2. Scoring returns 503 when unconfigured
res = await handleAiRequest(
  req("POST", "/api/writing/score", { tasks: [{ index: 1, prompt: "Chart", text: "My essay text.", minWords: 150 }] }),
  aiStore
);
assert.equal(res.status, 503);
body = await res.json();
assert.equal(body.code, "AI_NOT_CONFIGURED");
assert.match(body.error, /unavailable/i);

// 3. Save config: API key is masked and never returned in plaintext
res = await handleAiRequest(
  req("PUT", "/api/ai/config", {
    apiKey: "sk-ms-test-secret-key-OUCU",
    baseUrl: "https://api.moonshot.ai/v1/",
    retryPolicy: "default",
    models: [{ id: "kimi-k3", label: "Kimi K3" }],
    activeModelId: "kimi-k3",
  }),
  aiStore
);
assert.equal(res.status, 200);
body = await res.json();
assert.equal(body.hasApiKey, true);
assert.equal(body.apiKey, undefined, "Raw API key must never be returned to browser");
assert.equal(body.maskedApiKey, maskApiKey("sk-ms-test-secret-key-OUCU"));
assert.equal(body.baseUrl, "https://api.moonshot.ai/v1");
assert.equal(body.models.length, 1);
assert.equal(body.activeModelId, "kimi-k3");

// Updating Base URL without sending apiKey keeps existing saved key
res = await handleAiRequest(
  req("PUT", "/api/ai/config", {
    baseUrl: "https://api.moonshot.ai/v1",
    retryPolicy: "aggressive",
    models: [{ id: "kimi-k3", label: "Kimi K3" }],
    activeModelId: "kimi-k3",
  }),
  aiStore
);
assert.equal(res.status, 200);
body = await res.json();
assert.equal(body.hasApiKey, true);
assert.equal(body.retryPolicy, "aggressive");

// 4. Fetch models via /ielts/api/ai/models using saved key
let seenAuth = "";
res = await handleAiRequest(
  req("POST", "/ielts/api/ai/models", { baseUrl: "https://api.moonshot.ai/v1" }),
  aiStore,
  {},
  async (url, init) => {
    seenAuth = init.headers.Authorization;
    assert.equal(String(url), "https://api.moonshot.ai/v1/models");
    return new Response(JSON.stringify({ data: [{ id: "kimi-k3", display_name: "Kimi K3" }] }), { status: 200 });
  }
);
assert.equal(res.status, 200);
assert.equal(seenAuth, "Bearer sk-ms-test-secret-key-OUCU");
body = await res.json();
assert.deepEqual(body.models, [{ id: "kimi-k3", label: "Kimi K3" }]);

// 5. Writing score retries transient 503 and returns normalized band + comments + disclaimer
let calls = 0;
res = await handleAiRequest(
  req("POST", "/ielts/api/writing/score", {
    tasks: [{ index: 1, prompt: "Describe the chart.", text: "The chart illustrates...", minWords: 150 }],
  }),
  aiStore,
  {},
  async (url) => {
    calls += 1;
    assert.equal(String(url), "https://api.moonshot.ai/v1/chat/completions");
    if (calls === 1) return new Response("busy", { status: 503 });
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                band: 6.7,
                comments: ["Clear overview of main trends.", "Minor article errors."],
              }),
            },
          },
        ],
      }),
      { status: 200 }
    );
  }
);
assert.equal(res.status, 200);
assert.equal(calls, 2);
body = await res.json();
assert.equal(body.marked, true);
assert.equal(body.band, 6.5);
assert.deepEqual(body.comments, ["Clear overview of main trends.", "Minor article errors."]);
assert.equal(body.disclaimer, PRACTICE_DISCLAIMER);

// 6. Clear API key
res = await handleAiRequest(
  req("PUT", "/api/ai/config", { clearApiKey: true, baseUrl: "", retryPolicy: "default", models: [] }),
  aiStore
);
assert.equal(res.status, 200);
body = await res.json();
assert.equal(body.hasApiKey, false);

// 7. UI render checks (zero inline styles, entrance, panel, Writing result disclaimer)
const aiConfigJs = fs.readFileSync(path.join(ROOT, "assets", "js", "ai-config.mjs"), "utf8");
assert.ok(!/style="/.test(aiConfigJs), "ai-config.mjs must be free of inline styles");

const entrance = renderAiConfigEntranceHtml();
assert.match(entrance, /href="#settings"/);
assert.match(entrance, /AI Scoring Config/);

const panel = renderAiConfigHtml({
  backHash: "#board/catalogue",
  config: {
    hasApiKey: true,
    maskedApiKey: "sk-ms-bJ••••OUCU",
    baseUrl: "https://api.moonshot.ai/v1",
    retryPolicy: "default",
    models: [{ id: "kimi-k3", label: "Kimi K3" }],
    activeModelId: "kimi-k3",
  },
});
assert.match(panel, /Use the existing saved API key\./);
assert.match(panel, /https:\/\/api\.moonshot\.ai\/v1/);
assert.match(panel, /Restore defaults/);
assert.match(panel, /Fetch available models/);
assert.match(panel, /kimi-k3/);
assert.ok(!/style="/.test(panel), "AI config panel must be free of inline styles");

const writingResult = renderResultHtml({
  moduleKey: "writing",
  moduleTitle: "Writing",
  paperTitle: "Cambridge IELTS 4 — Test 1",
  result: {
    marked: true,
    band: 6.5,
    comments: ["Clear overview."],
    disclaimer: PRACTICE_DISCLAIMER,
  },
  backHash: "#set/4/1",
  boardHash: "#board/catalogue",
});
assert.match(writingResult, /Practice band/);
assert.match(writingResult, /6\.5/);
assert.match(writingResult, /Clear overview\./);
assert.match(writingResult, /This is practice feedback, not an official IELTS mark\./);
assert.ok(!/style="/.test(writingResult), "Writing result must be free of inline styles");

console.log("PASS  AI config panel & server-side Writing scorer tests");
