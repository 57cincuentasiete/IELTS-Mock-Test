// Listening answer paper: one part at a time, with the answer typed into the question
// (form gaps, radios, and selects), matching the CD-IELTS listening view.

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

function answerValue(exam, n) {
  return exam.answers[n] === undefined ? "" : String(exam.answers[n]);
}

function textInput(exam, n) {
  const value = answerValue(exam, n);
  return `<input type="text" class="answer answer-input" autocomplete="off" data-q-input="${n}" data-answer-id="${n}" value="${esc(value)}" aria-label="Answer for question ${n}">`;
}

function gapLine(exam, n, text) {
  const open = n === exam.currentQuestion ? " highlight" : "";
  const source = text || `Question ${n}`;
  const html = /_{3,}/.test(source)
    ? esc(source).replace(/_{3,}/, textInput(exam, n))
    : `${esc(source)} ${textInput(exam, n)}`;
  return `<p id="q-slot-${n}" class="paper-line${open}" data-q="${n}"><span class="q-number">${n}</span> ${html}</p>`;
}

function choiceBlock(exam, n, text, options, mode) {
  const open = n === exam.currentQuestion ? " highlight" : "";
  const value = answerValue(exam, n);
  let controls = "";
  if (mode === "select") {
    controls = `<select class="answer answer-select" data-q-input="${n}" data-answer-id="${n}" aria-label="Answer for question ${n}">
      <option value="">Select</option>
      ${options
        .map((option) => {
          const key = String(option).split(/\s+/)[0];
          return `<option value="${esc(key)}" ${value === key ? "selected" : ""}>${esc(option)}</option>`;
        })
        .join("")}
    </select>`;
  } else {
    controls = `<div class="q-options">${options
      .map((option, index) => {
        const letter = mode === "plain" ? String(option) : String.fromCharCode(65 + index);
        const label = mode === "plain" ? esc(option) : `<strong>${letter}</strong> ${esc(option)}`;
        return `<label class="q-option">
          <input type="radio" class="answer" name="q-${n}" value="${esc(letter)}" data-q-input="${n}" data-question-id="${n}" ${value === letter ? "checked" : ""}>
          <span>${label}</span>
        </label>`;
      })
      .join("")}</div>`;
  }
  return `<div id="q-slot-${n}" class="paper-question${open}" data-q="${n}">
    <p class="paper-prompt"><span class="q-number">${n}</span> ${esc(text || "")}</p>
    ${controls}
  </div>`;
}

function groupBlock(exam, part, group) {
  const questions = (group.questions || []).filter(
    (question) => question.number >= part.range[0] && question.number <= part.range[1]
  );
  if (!questions.length) return { html: "", used: [] };
  const heading =
    group.heading ||
    `Questions ${questions[0].number}${DASH}${questions[questions.length - 1].number}`;
  const optionList =
    group.type === "select" && group.options
      ? `<ul class="q-group-list">${group.options.map((option) => `<li>${esc(option)}</li>`).join("")}</ul>`
      : "";
  const cards = questions
    .map((question) => {
      if (group.type === "mcq") {
        return choiceBlock(exam, question.number, question.text, question.options || [], "mcq");
      }
      if (group.type === "tfng" || group.type === "yesno") {
        const options =
          group.options ||
          (group.type === "yesno" ? ["YES", "NO", "NOT GIVEN"] : ["TRUE", "FALSE", "NOT GIVEN"]);
        return choiceBlock(exam, question.number, question.text, options, "plain");
      }
      if (group.type === "select") {
        return choiceBlock(exam, question.number, question.text, group.options || [], "select");
      }
      return gapLine(exam, question.number, question.text);
    })
    .join("");
  return {
    html: `<section class="paper-group">
      <h3 class="q-group-heading">${esc(heading)}</h3>
      ${group.instruction ? `<p class="q-group-instruction">${esc(group.instruction)}</p>` : ""}
      ${optionList}
      ${cards}
    </section>`,
    used: questions.map((question) => question.number),
  };
}

function paperHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((item) => item.index === part.index);
  const used = new Set();
  const blocks = [];
  for (const group of (cpart && cpart.groups) || []) {
    const rendered = groupBlock(exam, part, group);
    rendered.used.forEach((number) => used.add(number));
    if (rendered.html) blocks.push(rendered.html);
  }
  const rest = [];
  for (let n = part.range[0]; n <= part.range[1]; n += 1) {
    if (!used.has(n)) rest.push(gapLine(exam, n, `Question ${n} ______`));
  }
  if (rest.length) {
    blocks.push(`<section class="paper-group">${rest.join("")}</section>`);
  }
  return blocks.join("");
}

export function renderListeningWorkspaceHtml(exam, part) {
  const cpart =
    exam.content && exam.content.parts && exam.content.parts.find((item) => item.index === part.index);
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
      <section class="exam-pane listening-paper" aria-label="Listening questions">
        <h2 class="pane-title">Questions ${part.range[0]}${DASH}${part.range[1]}</h2>
        ${figure}
        ${script}
        <div class="exercises">${paperHtml(exam, part)}</div>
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
