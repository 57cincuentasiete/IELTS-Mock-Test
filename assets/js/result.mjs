import { formatBand } from "./score.mjs";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function tableNote(moduleKey) {
  if (moduleKey === "listening") {
    return "Forty questions, one mark each. The band comes from the published IELTS Listening raw-score table.";
  }
  if (moduleKey === "reading") {
    return "Forty questions, one mark each. The band comes from the published IELTS Academic Reading raw-score table.";
  }
  return "";
}

export function renderResultHtml({
  moduleKey,
  moduleTitle,
  paperTitle,
  result,
  loading = false,
  unavailableMessage = "",
  backHash,
  boardHash,
}) {
  const title = moduleTitle || "Test";
  const paper = paperTitle ? `<p class="result-paper">${esc(paperTitle)}</p>` : "";
  const actions = `
    <div class="result-actions">
      ${backHash ? `<a class="btn btn-outline" href="${esc(backHash)}">Back to the test</a>` : ""}
      ${unavailableMessage && moduleKey === "writing" ? `<a class="btn btn-outline" href="#settings">AI Scoring Config</a>` : ""}
      <a class="btn btn-primary" href="${esc(boardHash || "#board/catalogue")}">Main board</a>
    </div>
  `;

  let body = "";
  if (loading) {
    body = `<p class="result-note" role="status">Scoring your writing composition…</p>`;
  } else if (unavailableMessage) {
    body = `<div class="message info" role="status">${esc(unavailableMessage)}</div>`;
  } else if (moduleKey === "writing" && result && result.marked) {
    const commentsHtml =
      Array.isArray(result.comments) && result.comments.length > 0
        ? `<ul class="result-comments">${result.comments.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`
        : "";
    const disclaimer = result.disclaimer || "This is practice feedback, not an official IELTS mark.";
    body = `
      <div class="result-scores">
        <p class="result-band"><span class="result-label">Practice band</span> <strong>${esc(formatBand(result.band))}</strong></p>
      </div>
      ${commentsHtml}
      <p class="result-note">${esc(disclaimer)}</p>
    `;
  } else if (result && result.marked) {
    body = `
      <div class="result-scores">
        <p class="result-raw"><span class="result-label">Raw score</span> <strong>${esc(result.raw)}</strong><span class="result-of"> / ${esc(result.total)}</span></p>
        <p class="result-band"><span class="result-label">Band</span> <strong>${esc(formatBand(result.band))}</strong></p>
      </div>
      <p class="result-note">${esc(tableNote(moduleKey))}</p>
    `;
  } else if (result && !result.marked) {
    body = `<p class="result-note">This paper has no answer key, so the answers were not given a raw score or a band.</p>`;
  } else {
    body = `<p class="result-note">There is no attempt to mark. Finish a Listening or Reading test to see a raw score and a band.</p>`;
  }

  return `
    <div class="container result-page">
      <section class="result-card" data-result="${esc(moduleKey || "")}" data-marked="${result && result.marked ? "yes" : "no"}">
        <p class="result-kicker">${esc(title)}</p>
        <h1>Result</h1>
        ${paper}
        ${body}
        ${actions}
      </section>
    </div>
  `;
}
