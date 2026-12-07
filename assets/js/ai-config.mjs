function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const RETRY_POLICY_OPTIONS = [
  { value: "default", label: "Default (Transient errors)" },
  { value: "none", label: "No retries" },
  { value: "aggressive", label: "Aggressive (Up to 3 retries)" },
];

export async function fetchAiConfig(fetchFn = fetch) {
  const res = await fetchFn("./api/ai/config", { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not load AI config (HTTP ${res.status}).`);
  }
  return data;
}

export async function saveAiConfig(payload, fetchFn = fetch) {
  const res = await fetchFn("./api/ai/config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not save AI config (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchProviderModels(payload, fetchFn = fetch) {
  const res = await fetchFn("./api/ai/models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not fetch models (HTTP ${res.status}).`);
  }
  return Array.isArray(data.models) ? data.models : [];
}

export async function testAiConnection(payload, fetchFn = fetch) {
  const res = await fetchFn("./api/ai/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Connection test failed (HTTP ${res.status}).`);
  }
  return data;
}

export async function scoreWritingComposition(payload, fetchFn = fetch) {
  const res = await fetchFn("./api/writing/score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Writing scoring failed (HTTP ${res.status}).`);
    err.code = data.code || "";
    err.status = res.status;
    throw err;
  }
  return data;
}

export function renderAiConfigEntranceHtml() {
  return `<a class="library-entrance ai-config-entrance" href="#settings">
      <span class="library-entrance-copy">
        <span class="library-entrance-title">AI Scoring Config</span>
        <span class="library-entrance-sub">API key, base URL, retry policy, and models</span>
      </span>
      <span class="library-entrance-open">Open</span>
    </a>`;
}

function renderModelRowsHtml(models, activeModelId) {
  if (!Array.isArray(models) || models.length === 0) {
    return `<p class="ai-models-empty" role="status">No models configured yet. Add a model or click Fetch available models after entering your API key and Base URL.</p>`;
  }

  return `<div class="ai-models-list">
    ${models
      .map((model, idx) => {
        const id = String(model.id || "");
        const label = String(model.label || id);
        const isActive = activeModelId ? activeModelId === id : idx === 0;
        return `<div class="ai-model-row" data-model-index="${idx}">
          <label class="ai-model-active" title="Use this model for Writing scoring">
            <input type="radio" name="activeModel" value="${esc(id)}" ${isActive ? "checked" : ""}>
          </label>
          <input
            type="text"
            class="square-input ai-model-id"
            name="modelId"
            value="${esc(id)}"
            placeholder="Model ID (e.g. kimi-k3)"
            aria-label="Model ID"
          >
          <input
            type="text"
            class="square-input ai-model-label"
            name="modelLabel"
            value="${esc(label)}"
            placeholder="Display name"
            aria-label="Model display name"
          >
          <button
            type="button"
            class="btn btn-outline btn-sm"
            data-action="ai-remove-model"
            data-index="${idx}"
            aria-label="Remove model"
          >&times;</button>
        </div>`;
      })
      .join("")}
  </div>`;
}

export function renderApiKeyStatusHtml(hasApiKey) {
  return hasApiKey
    ? `<div class="ai-key-status-row">
        <span class="ai-key-saved">Use the existing saved API key.</span>
        <button type="button" class="btn btn-outline btn-sm" data-action="ai-clear-key">Clear key</button>
      </div>`
    : `<p class="ai-key-hint">No API key saved yet. Keys are stored on the server and never shown in full.</p>`;
}

export function renderAiConfigHtml({
  backHash = "#board/catalogue",
  config = null,
  statusMessage = "",
  errorMessage = "",
} = {}) {
  const c = config || {
    hasApiKey: false,
    maskedApiKey: "",
    baseUrl: "",
    retryPolicy: "default",
    models: [],
    activeModelId: "",
  };

  const feedback = errorMessage
    ? `<div class="message error" role="alert">${esc(errorMessage)}</div>`
    : statusMessage
      ? `<div class="message info" role="status">${esc(statusMessage)}</div>`
      : "";

  const retryOptions = RETRY_POLICY_OPTIONS.map(
    (opt) =>
      `<option value="${esc(opt.value)}" ${c.retryPolicy === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`
  ).join("");

  const savedKeyNote = renderApiKeyStatusHtml(c.hasApiKey);
  const keyInputClasses =
    c.hasApiKey && !c.pendingApiKey
      ? "square-input ai-api-key-input has-saved-key"
      : "square-input ai-api-key-input";

  return `<div class="container ai-config-page">
      <div class="breadcrumb-bar">
        <a class="btn btn-outline btn-sm" href="${esc(backHash)}">&larr; Back to Main Test Board</a>
      </div>

      <section class="library-header">
        <h1>AI Scoring Config</h1>
        <p class="board-subtitle">Configure your OpenAI-compatible provider for automatic Writing practice scoring.</p>
      </section>

      ${feedback}

      <form id="ai-config-form" class="ai-config-card">
        <div class="ai-config-section">
          <label class="ai-field" for="ai-api-key">
            <span class="ai-field-label">API key</span>
            <input
              id="ai-api-key"
              name="apiKey"
              type="password"
              autocomplete="off"
              class="${keyInputClasses}"
              value="${esc(c.pendingApiKey || "")}"
              placeholder="${esc(c.hasApiKey ? c.maskedApiKey : "Enter your API key")}"
            >
          </label>
          <div id="ai-key-status-mount">${savedKeyNote}</div>
        </div>

        <div class="ai-config-section">
          <h2 class="ai-section-heading">Customized settings</h2>

          <label class="ai-field" for="ai-base-url">
            <span class="ai-field-label">Base URL</span>
            <input
              id="ai-base-url"
              name="baseUrl"
              type="url"
              class="square-input"
              value="${esc(c.baseUrl || "")}"
              placeholder="https://api.moonshot.ai/v1"
            >
          </label>

          <label class="ai-field" for="ai-retry-policy">
            <span class="ai-field-label">Retry policy</span>
            <select id="ai-retry-policy" name="retryPolicy" class="square-select">
              ${retryOptions}
            </select>
          </label>
        </div>

        <div class="ai-config-section">
          <div class="ai-models-header">
            <div>
              <h2 class="ai-section-heading">Models</h2>
              <p class="ai-models-sub">Customized model catalog</p>
            </div>
            <div class="ai-models-actions">
              <button type="button" class="btn btn-outline btn-sm" data-action="ai-restore-defaults">Restore defaults</button>
              <button type="button" class="btn btn-outline btn-sm" data-action="ai-fetch-models">Fetch available models</button>
            </div>
          </div>

          <div id="ai-models-mount">
            ${renderModelRowsHtml(c.models, c.activeModelId)}
          </div>

          <div class="ai-models-footer">
            <button type="button" class="btn btn-outline btn-sm" data-action="ai-add-model">+ Add model</button>
          </div>
        </div>

        <div id="ai-test-result" class="ai-test-result" aria-live="polite"></div>

        <div class="ai-config-actions">
          <button type="button" class="btn btn-outline" data-action="ai-test-connection">Test connection</button>
          <button type="submit" class="btn btn-primary">Save settings</button>
        </div>
      </form>
    </div>`;
}
