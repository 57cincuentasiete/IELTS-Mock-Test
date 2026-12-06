// Writing room: task prompt on the left, response and live word count on the right.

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
  const promptBody = task
    ? `${(task.prompt || []).map((line) => `<p>${esc(line)}</p>`).join("")}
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
    <div class="exam-workspace split writing-split split-part">
      <section class="exam-pane writing-prompt split-left" aria-label="Writing task prompt">
        <h2 class="pane-title">Writing Task ${part.index}</h2>
        ${promptBody}
      </section>
      <button type="button" class="split-handle" aria-label="Drag to resize the task and the answer"></button>
      <section class="exam-pane writing-response split-right" aria-label="Writing response editor">
        <div class="writing-editor-wrap">
          <textarea
            id="writing-response-input"
            class="writing-textarea"
            data-writing-part="${part.index}"
            data-min-words="${minWords}"
            placeholder="Type your response here."
            aria-label="Writing Task ${part.index} response"
          >${esc(draft)}</textarea>
          <div id="writing-word-bar" class="word-count-bar ${met ? "met" : "short"}">
            <span id="writing-word-count">Words: ${words}</span>
            <span id="writing-word-goal">${met ? `Minimum ${minWords} words reached` : `At least ${minWords} words`}</span>
          </div>
        </div>
      </section>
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
    if (counter) counter.textContent = `Words: ${words}`;
    if (goal) goal.textContent = met ? `Minimum ${minWords} words reached` : `At least ${minWords} words`;
    if (bar) {
      bar.classList.toggle("met", met);
      bar.classList.toggle("short", !met);
    }
    if (onChange) onChange();
  });
}
