// Writing room: pink bar, part card, prompt on the left, answer and word count on the right.
import { renderListeningFooterHtml } from "./listening.mjs";

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function countWords(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const WIFI = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 18a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4.2-2.4 1.4 1.4a4 4 0 0 1 5.6 0l1.4-1.4a6 6 0 0 0-8.4 0zM4.9 12.7l1.4 1.4a8 8 0 0 1 11.4 0l1.4-1.4a10 10 0 0 0-14.2 0zM2 9.8l1.4 1.4a12 12 0 0 1 17.2 0L22 9.8A14 14 0 0 0 2 9.8z"/></svg>`;
const BELL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"/></svg>`;
const MENU = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>`;
const PENCIL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;

function taskFor(exam, part) {
  const tasks = exam.content && exam.content.tasks;
  if (!Array.isArray(tasks)) return null;
  return tasks.find((task) => task.index === part.index) || null;
}

export function renderWritingWorkspaceHtml(exam, part) {
  const task = taskFor(exam, part);
  const minWords = (task && task.minWords) || part.minWords;
  const draft = exam.answers[part.index] || "";
  const words = countWords(draft);
  const met = words >= minWords;
  const promptLines = task
    ? (task.prompt || []).filter((line) => !/^write at least \d+ words\.?$/i.test(String(line).trim()))
    : [];
  const promptBody = task
    ? `${promptLines.map((line) => `<p>${esc(line)}</p>`).join("")}
       ${
         task.image
           ? `<figure class="writing-figure"><img src="${esc(task.image)}" alt="${esc(task.imageAlt || "Writing task diagram")}"></figure>`
           : ""
       }`
    : `<div class="prep-panel">
        <h2>Task prompt</h2>
        <p>This task is ready for an uploaded prompt. Add it under <code>writing.tasks</code> in the test JSON.</p>
      </div>`;

  return `
    <div class="exam-workspace split writing-split split-part gel-writing-split">
      <section class="exam-pane writing-prompt split-left" aria-label="Writing task prompt">
        ${promptBody}
      </section>
      <button type="button" class="split-handle" aria-label="Drag to resize the task and the answer"></button>
      <section class="exam-pane writing-response split-right" aria-label="Writing response editor">
        <div class="writing-editor-wrap gel-writing-editor">
          <textarea
            id="writing-response-input"
            class="writing-textarea"
            data-writing-part="${part.index}"
            data-min-words="${minWords}"
            aria-label="Writing Task ${part.index} response"
          >${esc(draft)}</textarea>
          <p id="writing-word-bar" class="gel-word-count ${met ? "met" : "short"}">
            <span id="writing-word-count">Word count: ${words}</span>
          </p>
        </div>
      </section>
    </div>
  `;
}

export function renderWritingRoomHtml({ exam, part, parts, candidateName, backHash }) {
  const menu = (parts || [])
    .map(
      (item) =>
        `<button type="button" class="gel-menu-item ${item.index === part.index ? "current" : ""}" data-action="goto-part" data-part="${item.index}">${esc(item.label)}</button>`
    )
    .join("");
  const minutes = part.minWords >= 250 ? 40 : 20;
  const instruction = `You should spend about ${minutes} minutes on this task. Write at least ${part.minWords} words.`;
  return `
    <div class="exam-shell gel-room">
      <header class="gel-top">
        <div class="gel-ident">
          <div class="gel-name">${esc(candidateName)}</div>
          <div id="gel-time" class="gel-time">60 minutes remaining</div>
        </div>
        <div class="gel-tools">
          <button type="button" class="gel-finish" data-action="finish-test" data-href="${esc(backHash)}">Finish test</button>
          <span class="gel-icon-btn" aria-hidden="true">${WIFI}</span>
          <button type="button" class="gel-icon-btn" data-action="open-help" aria-label="Help">${BELL}</button>
          <button type="button" class="gel-icon-btn" data-action="toggle-part-menu" aria-label="Parts">${MENU}</button>
          <button type="button" class="gel-icon-btn" aria-label="Notes">${PENCIL}</button>
          <div id="gel-part-menu" class="gel-menu" hidden>${menu}</div>
        </div>
      </header>
      <div class="gel-reading-body">
        <section class="gel-part-card">
          <h1>${esc(part.label)}</h1>
          <p>${esc(instruction)}</p>
        </section>
        ${renderWritingWorkspaceHtml(exam, part)}
      </div>
      ${renderListeningFooterHtml(exam, parts)}
    </div>
  `;
}

export function bindWritingEditor(exam, onChange) {
  const writingArea = document.getElementById("writing-response-input");
  if (!writingArea || writingArea.dataset.bound === "1") return;
  writingArea.dataset.bound = "1";
  writingArea.addEventListener("input", () => {
    const partIndex = Number(writingArea.dataset.writingPart);
    const minWords = Number(writingArea.dataset.minWords) || 0;
    const words = countWords(writingArea.value);
    exam.answers[partIndex] = writingArea.value;
    const counter = document.getElementById("writing-word-count");
    const goal = document.getElementById("writing-word-goal");
    const bar = document.getElementById("writing-word-bar");
    const met = words >= minWords;
    if (counter) counter.textContent = `Word count: ${words}`;
    if (goal) goal.textContent = met ? `Minimum ${minWords} words reached` : `At least ${minWords} words`;
    if (bar) {
      bar.classList.toggle("met", met);
      bar.classList.toggle("short", !met);
    }
    if (onChange) onChange();
  });
}
