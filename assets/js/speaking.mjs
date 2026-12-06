// Speaking room: interview prompts, cue card, preparation clock, and local recording.

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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
    <div class="exam-workspace single">
      <section class="exam-pane speaking-pane" aria-label="Speaking prompt">
        <h2 class="pane-title">${esc(part.label)}</h2>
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
