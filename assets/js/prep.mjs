// Test preparation screen shown before each module.
import { armListeningAutoplay } from "./listening.mjs?v=20261207d";

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const MODULE_NOTES = {
  listening: [
    "There are four parts and 40 questions. The recording in a full test is played once.",
    "In this practice room you can pause and move the recording when an audio file is attached.",
    "Read the questions for the part before you listen, then type or select each answer.",
  ],
  reading: [
    "There are three passages and 40 questions. The clock runs for 60 minutes.",
    "On a wide screen the passage stays on the left and the questions on the right. Each pane scrolls on its own.",
    "Select text in the passage and right-click to highlight it or leave a note.",
  ],
  writing: [
    "There are two tasks. Task 1 should take about 20 minutes and at least 150 words.",
    "Task 2 should take about 40 minutes and at least 250 words.",
    "The word count updates as you type. It does not include the task prompt.",
  ],
  speaking: [
    "Part 1 is a short interview. Part 2 is a long turn with one minute to prepare.",
    "Part 3 is a discussion of the Part 2 topic.",
    "If this browser allows a microphone, you can record an answer. The recording stays on this device.",
  ],
};

let checkAudio = null;
let micTimer = null;
let micStream = null;
let micContext = null;

function stopCheckAudio() {
  if (checkAudio) {
    try {
      checkAudio.pause();
      checkAudio.currentTime = 0;
    } catch {
      /* ignore audio cleanup errors */
    }
    checkAudio = null;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore speechSynthesis cleanup errors */
    }
  }
}

function stopMic() {
  if (micTimer) {
    clearInterval(micTimer);
    micTimer = null;
  }
  if (micStream) {
    micStream.getTracks().forEach((track) => track.stop());
    micStream = null;
  }
  if (micContext) {
    micContext.close().catch(() => {});
    micContext = null;
  }
}

export function closePrepUi() {
  stopCheckAudio();
  stopMic();
}

export function renderPrepHtml({ set, mod, moduleKey, startHash, backHash }) {
  const notes = MODULE_NOTES[moduleKey] || [];
  const questionCount = mod.parts.reduce((sum, part) => sum + (part.range[1] - part.range[0] + 1), 0);
  const partLines = mod.parts
    .map(
      (part) =>
        `<li><strong>${esc(part.label)}</strong> ${esc(part.instruction)}</li>`
    )
    .join("");
  const noteLines = notes.map((line) => `<li>${esc(line)}</li>`).join("");

  const deviceCheck =
    moduleKey === "listening"
      ? `<section class="prep-panel" aria-label="Headphone check">
          <h2>Headphone check</h2>
          <p>Play the test sound and check that you can hear it clearly before the recording starts.</p>
          <div class="prep-check-row">
            <button type="button" id="prep-tone-btn" class="btn btn-outline">Play test sound</button>
            <span id="prep-tone-status" class="prep-status">Test sound not played yet</span>
          </div>
        </section>`
      : moduleKey === "speaking"
        ? `<section class="prep-panel" aria-label="Microphone check">
            <h2>Microphone check</h2>
            <p>Play a short check if you want to record your answers. You can still practise aloud if a microphone is not available.</p>
            <div class="prep-check-row">
              <button type="button" id="prep-mic-btn" class="btn btn-outline">Check microphone</button>
              <span id="prep-mic-status" class="prep-status">Not checked</span>
            </div>
            <div class="mic-meter" aria-hidden="true"><div id="prep-mic-level" class="mic-meter-fill"></div></div>
          </section>`
        : "";

  return `
    <div class="exam-shell prep-shell">
      <div class="exam-red-strip" aria-hidden="true"></div>
      <header class="exam-top-bar">
        <div class="exam-top-left">
          <span class="student-pill">${esc(set.fullTitle)}</span>
        </div>
        <div class="exam-top-center">
          <span class="timer-pill">Preparation</span>
        </div>
        <div class="exam-top-right">
          <a class="help-btn exit-btn" href="${esc(backHash)}">Back</a>
        </div>
      </header>
      <div class="prep-scroll">
        <article class="prep-card">
          <p class="pane-kicker">Test preparation</p>
          <h1 id="prep-title" tabindex="-1">${esc(mod.title)}</h1>
          <p class="prep-meta">${esc(mod.shortTime)} · ${mod.parts.length} parts · ${questionCount} questions</p>
          <section class="prep-panel" aria-label="What this test includes">
            <h2>Before you start</h2>
            <ul class="prep-list">${noteLines}</ul>
            <ol class="prep-parts">${partLines}</ol>
          </section>
          ${deviceCheck}
          <label class="prep-confirm">
            <input type="checkbox" id="prep-confirm">
            <span>I have read the instructions for ${esc(mod.title)} and I am ready to start.</span>
          </label>
          <p id="prep-gate" class="prep-gate" hidden>Confirm the instructions before starting the test.</p>
          <div class="prep-actions">
            <a class="btn btn-outline" href="${esc(backHash)}">Back</a>
            <button type="button" class="btn btn-primary" id="prep-begin" data-start="${esc(startHash)}">
              Start ${esc(mod.title)}
            </button>
          </div>
        </article>
      </div>
    </div>
  `;
}

export function bindPrep() {
  const toneBtn = document.getElementById("prep-tone-btn");
  if (toneBtn) {
    toneBtn.addEventListener("click", async () => {
      const status = document.getElementById("prep-tone-status");
      const phrase = "The price of the shirt is nine pounds and fifteen pence.";
      stopCheckAudio();
      const fallbackToSpeech = () => {
        if (typeof window !== "undefined" && window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
          const utter = new SpeechSynthesisUtterance(phrase);
          utter.lang = "en-GB";
          utter.rate = 0.95;
          utter.onend = () => {
            if (status) status.textContent = "Test sound finished. Start when you are ready.";
          };
          utter.onerror = () => {
            if (status) status.textContent = "Could not play the test sound. Check your browser audio settings.";
          };
          if (status) status.textContent = "Playing test sound…";
          window.speechSynthesis.speak(utter);
          return;
        }
        if (status) status.textContent = "Could not play the test sound. Check your browser audio settings.";
      };

      try {
        const audio = new Audio("./assets/audio/headphone-check.wav");
        checkAudio = audio;
        if (status) status.textContent = "Playing test sound…";
        audio.onended = () => {
          if (checkAudio === audio) checkAudio = null;
          if (status) status.textContent = "Test sound finished. Start when you are ready.";
        };
        audio.onerror = () => {
          if (checkAudio === audio) checkAudio = null;
          fallbackToSpeech();
        };
        await audio.play();
      } catch {
        checkAudio = null;
        fallbackToSpeech();
      }
    });
  }

  const micBtn = document.getElementById("prep-mic-btn");
  if (micBtn) {
    micBtn.addEventListener("click", async () => {
      const status = document.getElementById("prep-mic-status");
      stopMic();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (status) status.textContent = "This browser cannot open a microphone. You can still practise aloud.";
        return;
      }
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micContext = new AudioContext();
        const source = micContext.createMediaStreamSource(micStream);
        const analyser = micContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        let frames = 0;
        if (status) status.textContent = "Listening… speak for a moment.";
        micTimer = setInterval(() => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) {
            const n = (data[i] - 128) / 128;
            sum += n * n;
          }
          const level = Math.min(100, Math.round(Math.sqrt(sum / data.length) * 260));
          const fill = document.getElementById("prep-mic-level");
          if (fill) fill.style.width = `${level}%`;
          frames += 1;
          if (frames >= 30) {
            stopMic();
            if (status) status.textContent = "Microphone is working. The recording will stay on this device.";
          }
        }, 100);
      } catch {
        stopMic();
        if (status) status.textContent = "The microphone was not allowed. You can still read the prompts and practise aloud.";
      }
    });
  }

  const begin = document.getElementById("prep-begin");
  if (begin) {
    begin.addEventListener("click", () => {
      const box = document.getElementById("prep-confirm");
      const gate = document.getElementById("prep-gate");
      if (!box || !box.checked) {
        if (gate) gate.hidden = false;
        if (box) box.focus();
        return;
      }
      if (gate) gate.hidden = true;
      const target = begin.dataset.start || "#board";
      if (target.endsWith("/listening")) {
        stopCheckAudio();
        armListeningAutoplay();
      }
      window.location.hash = target;
    });
  }
}
