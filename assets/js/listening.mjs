// Listening room: practice audio bar and the same accordion questions as Reading.

import { renderReadingQuestionsHtml } from "./reading.mjs";

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const DASH = "\u2013";

function clock(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function renderListeningAudioHtml(exam) {
  const src = exam.content && exam.content.audio ? String(exam.content.audio) : "";
  const has = Boolean(src);
  return `
    <div class="audio-controls" data-has-audio="${has ? "true" : "false"}">
      <button type="button" id="listening-play" class="audio-play-btn" ${has ? "" : "disabled"}>Play</button>
      <span id="listening-time" class="audio-time">00:00</span>
      <input type="range" id="listening-seek" class="audio-seek" min="0" max="1000" value="0" step="1" aria-label="Audio position" ${has ? "" : "disabled"}>
      <label class="audio-volume-label">
        <span>Volume</span>
        <input type="range" id="listening-volume" class="volume-slider" min="0" max="100" value="${Math.round((exam.audioVolume ?? 0.8) * 100)}" aria-label="Volume">
      </label>
      <span id="listening-audio-note" class="audio-note">${has ? "" : "No recording uploaded"}</span>
    </div>
  `;
}

export function renderListeningWorkspaceHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((p) => p.index === part.index);
  const figure =
    cpart && cpart.figure
      ? `<figure class="listening-figure"><img src="${esc(cpart.figure)}" alt="${esc(cpart.figureAlt || "Listening diagram")}"></figure>`
      : "";
  const script =
    cpart && cpart.script && !(exam.content && exam.content.audio)
      ? `<details class="practice-script">
          <summary>Practice script</summary>
          <p>Shown because this sample has no audio file yet. A recorded test hides the script.</p>
          <pre class="practice-script-body">${esc(cpart.script)}</pre>
        </details>`
      : "";

  return `
    <div class="exam-workspace single listening-workspace">
      <section class="exam-pane listening-questions" aria-label="Listening questions">
        <h2 class="pane-title">Questions ${part.range[0]}${DASH}${part.range[1]}</h2>
        ${figure}
        ${script}
        <div id="reading-questions-mount">${renderReadingQuestionsHtml(exam, part)}</div>
      </section>
    </div>
  `;
}

let audioEl = null;
let seeking = false;

function paintAudio() {
  if (!audioEl) return;
  const playBtn = document.getElementById("listening-play");
  const seek = document.getElementById("listening-seek");
  const time = document.getElementById("listening-time");
  const duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
  if (time) {
    time.textContent = `${clock(audioEl.currentTime)}${duration ? ` / ${clock(duration)}` : ""}`;
  }
  if (seek && duration && !seeking) {
    seek.value = String(Math.round((audioEl.currentTime / duration) * 1000));
  }
  if (playBtn) playBtn.textContent = audioEl.paused ? "Play" : "Pause";
}

function ensureAudio(src) {
  if (!audioEl) {
    audioEl = document.createElement("audio");
    audioEl.id = "listening-audio";
    audioEl.preload = "metadata";
    document.body.appendChild(audioEl);
    audioEl.addEventListener("timeupdate", paintAudio);
    audioEl.addEventListener("play", paintAudio);
    audioEl.addEventListener("pause", paintAudio);
    audioEl.addEventListener("ended", () => {
      const note = document.getElementById("listening-audio-note");
      if (note) note.textContent = "End of recording";
      paintAudio();
    });
    audioEl.addEventListener("error", () => {
      const note = document.getElementById("listening-audio-note");
      const playBtn = document.getElementById("listening-play");
      if (note) note.textContent = "The audio file could not be played";
      if (playBtn) playBtn.disabled = true;
    });
  }
  if (src && audioEl.getAttribute("src") !== src) audioEl.src = src;
  return audioEl;
}

export function captureListeningPlayback(exam) {
  if (!audioEl || !exam) return;
  exam.audioTime = audioEl.currentTime || 0;
  exam.audioPlaying = !audioEl.paused && !audioEl.ended;
  if (Number.isFinite(audioEl.volume)) exam.audioVolume = audioEl.volume;
}

export function closeListeningUi() {
  if (!audioEl) return;
  audioEl.pause();
  audioEl.remove();
  audioEl = null;
  seeking = false;
}

export function bindListeningPlayer(exam) {
  const playBtn = document.getElementById("listening-play");
  if (!playBtn || playBtn.dataset.bound === "1") return;
  playBtn.dataset.bound = "1";

  const src = exam.content && exam.content.audio ? String(exam.content.audio) : "";
  const audio = ensureAudio(src);
  audio.volume = exam.audioVolume ?? 0.8;
  const seek = document.getElementById("listening-seek");
  const volume = document.getElementById("listening-volume");

  playBtn.addEventListener("click", () => {
    if (!audio.src) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    paintAudio();
  });

  if (seek) {
    seek.addEventListener("pointerdown", () => {
      seeking = true;
    });
    seek.addEventListener("input", () => {
      if (!Number.isFinite(audio.duration) || !audio.duration) return;
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
      paintAudio();
    });
    const release = () => {
      seeking = false;
    };
    seek.addEventListener("change", release);
    seek.addEventListener("pointerup", release);
  }

  if (volume) {
    volume.addEventListener("input", () => {
      audio.volume = Number(volume.value) / 100;
      exam.audioVolume = audio.volume;
    });
  }

  paintAudio();
}
