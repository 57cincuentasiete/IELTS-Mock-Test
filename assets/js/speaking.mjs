// Speaking room: pale bar, part card, prompts, and a local recording control.
import { renderListeningFooterHtml } from "./listening.mjs";

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const WIFI = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 18a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4.2-2.4 1.4 1.4a4 4 0 0 1 5.6 0l1.4-1.4a6 6 0 0 0-8.4 0zM4.9 12.7l1.4 1.4a8 8 0 0 1 11.4 0l1.4-1.4a10 10 0 0 0-14.2 0zM2 9.8l1.4 1.4a12 12 0 0 1 17.2 0L22 9.8A14 14 0 0 0 2 9.8z"/></svg>`;
const BELL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5-6.7V3a2 2 0 1 0-4 0v1.3A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2z"/></svg>`;
const MENU = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z"/></svg>`;
const PENCIL = `<svg class="gel-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>`;

let clockTimer = null;
let recorder = null;
let recordStream = null;
let recordChunks = [];

function partContent(exam, part) {
  const parts = exam.content && exam.content.parts;
  if (!Array.isArray(parts)) return null;
  return parts.find((item) => item.index === part.index) || null;
}

function clockLabel(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function closeSpeakingUi() {
  if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
  if (recorder && recorder.state === "recording") {
    recorder.onstop = null;
    recorder.stop();
  }
  recorder = null;
  recordChunks = [];
  if (recordStream) {
    recordStream.getTracks().forEach((track) => track.stop());
    recordStream = null;
  }
}

function promptList(prompts) {
  if (!prompts || !prompts.length) {
    return `<div class="prep-panel"><p>Prompts for this part appear here when they are added to <code>speaking.parts</code> in the test JSON.</p></div>`;
  }
  return `<ol class="speaking-prompts">${prompts.map((line) => `<li>${esc(line)}</li>`).join("")}</ol>`;
}

export function renderSpeakingWorkspaceHtml(exam, part) {
  const block = partContent(exam, part);
  let body = "";

  if (part.index === 2 && block && block.topic) {
    const bullets = block.bullets || [];
    const prepSeconds = block.prepSeconds || 60;
    const speakSeconds = block.speakSeconds || 120;
    body = `
      <article class="cue-card">
        <h3>${esc(block.topic)}</h3>
        <p>You should say:</p>
        <ul>${bullets.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      </article>
      <div class="speak-clocks">
        <button type="button" id="speak-prep-btn" class="btn btn-outline" data-prep="${prepSeconds}" data-speak="${speakSeconds}">
          Start ${Math.round(prepSeconds / 60)}-minute preparation
        </button>
        <p id="speak-clock-readout" class="speak-clock-readout">Preparation has not started. You will have ${prepSeconds} seconds to prepare, then up to ${speakSeconds} seconds to speak.</p>
      </div>
    `;
  } else if (part.index === 2) {
    body = `<div class="prep-panel"><p>The cue card for this part appears here when it is added to <code>speaking.parts</code> in the test JSON.</p></div>`;
  } else {
    body = promptList(block && block.prompts);
  }

  return `
    <div class="exam-workspace single gel-speaking">
      <section class="exam-pane speaking-pane" aria-label="Speaking prompt">
        ${body}
        <div class="speak-record">
          <button type="button" id="speak-record-btn" class="btn btn-primary">Record answer</button>
          <p id="speak-record-status" class="prep-status">A recording stays in this browser. It is not uploaded.</p>
          <audio id="speak-playback" controls hidden></audio>
        </div>
      </section>
    </div>
  `;
}

function cardInstruction(part) {
  if (part.index === 2) return "You have 1 minute to prepare and should speak for 1 to 2 minutes.";
  if (part.index === 3) return "This part takes about 4 to 5 minutes. Discuss the topic in more detail.";
  return "This part takes about 4 to 5 minutes. Answer questions about yourself and familiar topics.";
}

export function renderSpeakingRoomHtml({ exam, part, parts, candidateName, backHash }) {
  const menu = (parts || [])
    .map(
      (item) =>
        `<button type="button" class="gel-menu-item ${item.index === part.index ? "current" : ""}" data-action="goto-part" data-part="${item.index}">${esc(item.label)}</button>`
    )
    .join("");
  return `
    <div class="exam-shell gel-room">
      <header class="gel-top">
        <div class="gel-ident">
          <div class="gel-name">${esc(candidateName)}</div>
          <div id="gel-time" class="gel-time">14 minutes remaining</div>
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
          <p>${esc(cardInstruction(part))}</p>
        </section>
        ${renderSpeakingWorkspaceHtml(exam, part)}
      </div>
      ${renderListeningFooterHtml(exam, parts)}
    </div>
  `;
}

function startCountdown(readout, seconds, runningText, doneText, onDone) {
  if (clockTimer) clearInterval(clockTimer);
  let left = seconds;
  readout.textContent = `${runningText} ${clockLabel(left)}`;
  clockTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(clockTimer);
      clockTimer = null;
      readout.textContent = doneText;
      if (onDone) onDone();
      return;
    }
    readout.textContent = `${runningText} ${clockLabel(left)}`;
  }, 1000);
}

export function bindSpeakingRoom() {
  closeSpeakingUi();
  const prepBtn = document.getElementById("speak-prep-btn");
  const readout = document.getElementById("speak-clock-readout");
  if (prepBtn && readout && prepBtn.dataset.bound !== "1") {
    prepBtn.dataset.bound = "1";
    prepBtn.addEventListener("click", () => {
      const prepSeconds = Number(prepBtn.dataset.prep) || 60;
      const speakSeconds = Number(prepBtn.dataset.speak) || 120;
      prepBtn.disabled = true;
      startCountdown(readout, prepSeconds, "Preparation", "Preparation finished. Speak when you are ready.", () => {
        startCountdown(
          readout,
          speakSeconds,
          "Speaking",
          "Speaking time finished. You can stop or play back a recording.",
          null
        );
      });
    });
  }

  const recordBtn = document.getElementById("speak-record-btn");
  const status = document.getElementById("speak-record-status");
  const playback = document.getElementById("speak-playback");
  if (!recordBtn || recordBtn.dataset.bound === "1") return;
  recordBtn.dataset.bound = "1";

  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) {
    recordBtn.hidden = true;
    if (status) status.textContent = "Recording is not available in this browser. Read the prompts and practise aloud.";
    return;
  }

  recordBtn.addEventListener("click", async () => {
    if (recorder && recorder.state === "recording") {
      recorder.stop();
      return;
    }
    try {
      recordStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordChunks = [];
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      recorder = mime ? new MediaRecorder(recordStream, { mimeType: mime }) : new MediaRecorder(recordStream);
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) recordChunks.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordChunks, { type: recorder.mimeType || "audio/webm" });
        if (playback) {
          playback.src = URL.createObjectURL(blob);
          playback.hidden = false;
        }
        if (recordStream) {
          recordStream.getTracks().forEach((track) => track.stop());
          recordStream = null;
        }
        recordBtn.textContent = "Record answer";
        if (status) status.textContent = "Recording saved in this browser for this sitting. It is not uploaded.";
      };
      recorder.start();
      recordBtn.textContent = "Stop recording";
      if (status) status.textContent = "Recording…";
    } catch {
      if (status) status.textContent = "The microphone was not allowed. You can still practise aloud.";
    }
  });
}
