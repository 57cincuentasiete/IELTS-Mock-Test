// Draggable divider between the prompt and the answer pane (Reading and Writing).

const basisByModule = { reading: "50%", writing: "50%" };
let resizeBound = false;
let activeModule = "reading";

function currentLeft() {
  return document.querySelector(".split-part .split-left");
}

function applyBasis() {
  const left = currentLeft();
  if (!left) return;
  if (window.matchMedia("(max-width: 820px)").matches) {
    left.style.flexGrow = "";
    left.style.flexShrink = "";
    left.style.flexBasis = "";
    left.style.width = "";
    return;
  }
  left.style.flexGrow = "0";
  left.style.flexShrink = "0";
  left.style.flexBasis = basisByModule[activeModule] || "50%";
  left.style.width = basisByModule[activeModule] || "50%";
}

export function bindSplit(moduleKey) {
  if (moduleKey) activeModule = moduleKey;
  const handle = document.querySelector(".split-handle");
  const part = document.querySelector(".split-part");
  if (!handle || !part || handle.dataset.bound === "1") return;
  handle.dataset.bound = "1";
  applyBasis();
  if (!resizeBound) {
    resizeBound = true;
    window.addEventListener("resize", applyBasis);
  }

  handle.addEventListener("pointerdown", (event) => {
    if (window.matchMedia("(max-width: 820px)").matches) return;
    const left = currentLeft();
    if (!left) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    const move = (ev) => {
      const rect = part.getBoundingClientRect();
      const next = Math.min(Math.max(ev.clientX - rect.left, 220), rect.width - 220);
      basisByModule[activeModule] = `${Math.round(next)}px`;
      applyBasis();
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  });
}
