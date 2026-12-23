import {
  MARQUEE_SPEED_PRESETS,
  fitHorizontalTextToContainer,
  getAdjacentMarqueeSpeed,
  getNextMarqueeSpeed,
  normalizeMessage,
  resolveMarqueeSpeed,
  resolveSignColor,
  resolveSignColorPreset,
} from "./fitText.mjs?v=20261223-launch";
import { renderInlineMarkdown } from "./markdown.mjs?v=20261223-launch";
import {
  readCachedColor,
  readCachedMessage,
  readCachedSpeed,
  writeCachedColor,
  writeCachedMessage,
  writeCachedSpeed,
} from "./preferences.mjs?v=20261223-launch";
import {
  MAX_MESSAGE_LENGTH,
  buildShareUrl,
  parseShareParams,
} from "./share.mjs?v=20261223-launch";

const form = document.querySelector("[data-setup-form]");
const input = document.querySelector("[data-message-input]");
const clearButton = document.querySelector("[data-clear-button]");
const shareButton = document.querySelector("[data-share-button]");
const shareStatus = document.querySelector("[data-share-status]");
const startButton = document.querySelector("[data-start-button]");
const setupView = document.querySelector("[data-setup-view]");
const screenView = document.querySelector("[data-screen-view]");
const screenToolbar = screenView.querySelector(".screen-toolbar");
const signArea = document.querySelector("[data-sign-area]");
const signText = document.querySelector("[data-sign-text]");
const pauseButton = document.querySelector("[data-pause-button]");
const liveSpeedButton = document.querySelector("[data-live-speed-button]");
const rotateButton = document.querySelector("[data-rotate-button]");
const fullScreenButton = document.querySelector("[data-fullscreen-button]");
const editButton = document.querySelector("[data-edit-button]");
const charCount = document.querySelector("[data-char-count]");
const colorInputs = [...document.querySelectorAll("[data-color-input]")];
const speedInput = document.querySelector("[data-speed-input]");
const speedDownButton = document.querySelector("[data-speed-down]");
const speedUpButton = document.querySelector("[data-speed-up]");
const speedValue = document.querySelector("[data-speed-value]");

const isFullScreenSupported = Boolean(
  document.fullscreenEnabled && screenView.requestFullscreen,
);

let controlsTimer = 0;
let shareStatusTimer = 0;
let fitFrame = 0;
let isPaused = false;
let isScrolling = false;
let isRotated = false;
let wakeLockSentinel = null;

if (!isFullScreenSupported) {
  fullScreenButton.hidden = true;
}

input.maxLength = MAX_MESSAGE_LENGTH;

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Offline caching is progressive enhancement and may be blocked in some contexts.
    });
  });
}

function syncPauseUi() {
  signText.classList.toggle("is-paused", isPaused && isScrolling);
  pauseButton.setAttribute("aria-pressed", String(isPaused));
  pauseButton.setAttribute(
    "aria-label",
    isPaused ? "Resume scrolling" : "Pause scrolling",
  );
}

function setPaused(nextPaused) {
  isPaused = Boolean(nextPaused);
  syncPauseUi();
}

function setRotated(nextRotated) {
  isRotated = Boolean(nextRotated);
  screenView.classList.toggle("is-rotated", isRotated);
  rotateButton.setAttribute("aria-pressed", String(isRotated));
  rotateButton.setAttribute(
    "aria-label",
    isRotated ? "Reset rotation" : "Rotate 90 degrees",
  );
  scheduleFit();
}

function syncFullScreenUi() {
  const isFullScreen = document.fullscreenElement === screenView;
  fullScreenButton.setAttribute("aria-pressed", String(isFullScreen));
  fullScreenButton.setAttribute(
    "aria-label",
    isFullScreen ? "Exit fullscreen" : "Toggle fullscreen",
  );
}

function scheduleFit() {
  cancelAnimationFrame(fitFrame);
  if (screenView.hidden) {
    return;
  }

  fitFrame = requestAnimationFrame(() => {
    if (screenView.hidden) {
      return;
    }

    const result = fitHorizontalTextToContainer({
      textElement: signText,
      containerElement: signArea,
      min: 4,
      max: 1100,
      speed: getSelectedSpeed(),
    });

    isScrolling = result.shouldScroll;
    signArea.classList.toggle("is-scrolling", result.shouldScroll);
    pauseButton.hidden = !result.shouldScroll;
    liveSpeedButton.hidden = !result.shouldScroll;
    signText.classList.remove("is-marquee");

    if (result.shouldScroll) {
      signText.getBoundingClientRect();
      signText.classList.add("is-marquee");
    }

    syncPauseUi();
  });
}

function handleViewportChange() {
  if (isRotated && window.innerWidth > window.innerHeight) {
    setRotated(false);
    return;
  }

  scheduleFit();
}

function getSelectedColor() {
  return resolveSignColor(colorInputs.find((colorInput) => colorInput.checked)?.value);
}

function applySignColor(color) {
  const preset = resolveSignColorPreset(color);

  document.documentElement.style.setProperty("--sign-color", preset.value);
  document.documentElement.style.setProperty("--sign-rgb", preset.rgb);
  document.documentElement.style.setProperty("--sign-contrast", preset.contrast);
}

function getSelectedSpeed() {
  return resolveMarqueeSpeed(speedInput?.value);
}

function setSelectedSpeed(speed) {
  const nextSpeed = resolveMarqueeSpeed(speed);

  speedInput.value = String(nextSpeed);
  speedValue.textContent = `${nextSpeed}x`;
  liveSpeedButton.textContent = `${nextSpeed}x`;
  speedDownButton.disabled = nextSpeed === MARQUEE_SPEED_PRESETS[0];
  speedUpButton.disabled =
    nextSpeed === MARQUEE_SPEED_PRESETS[MARQUEE_SPEED_PRESETS.length - 1];
  scheduleFit();
  return nextSpeed;
}

function setStartState() {
  const hasMessage = normalizeMessage(input.value).length > 0;
  startButton.disabled = !hasMessage;
  shareButton.disabled = !hasMessage;
  clearButton.hidden = input.value.length === 0;
  charCount.textContent = `${input.value.length}`;
}

function clearShareFeedback() {
  clearTimeout(shareStatusTimer);
  shareStatusTimer = 0;
  shareStatus.classList.remove("is-visible");
  shareStatus.textContent = "";
  shareButton.classList.remove("is-copied");
}

function showShareFeedback(message, isSuccess) {
  shareStatus.textContent = message;
  shareStatus.classList.add("is-visible");
  shareButton.classList.toggle("is-copied", isSuccess);

  clearTimeout(shareStatusTimer);
  shareStatusTimer = setTimeout(() => {
    clearShareFeedback();
  }, 2200);
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to legacy execCommand copy below when clipboard API is blocked.
    }
  }

  const helper = document.createElement("textarea");
  helper.value = text;
  helper.setAttribute("readonly", "");
  helper.style.position = "fixed";
  helper.style.top = "-9999px";
  helper.style.left = "-9999px";
  helper.style.opacity = "0";
  document.body.append(helper);
  helper.select();
  helper.setSelectionRange(0, helper.value.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    helper.remove();
  }

  return copied;
}

async function requestWakeLock() {
  if (
    screenView.hidden ||
    !navigator.wakeLock?.request ||
    (wakeLockSentinel && !wakeLockSentinel.released)
  ) {
    return;
  }

  try {
    const sentinel = await navigator.wakeLock.request("screen");
    if (screenView.hidden) {
      await sentinel.release().catch(() => {});
      return;
    }

    wakeLockSentinel = sentinel;
    sentinel.addEventListener("release", () => {
      if (wakeLockSentinel === sentinel) {
        wakeLockSentinel = null;
      }
    });
  } catch {
    // Wake Lock is best-effort and may be rejected on low battery or unsupported browsers.
  }
}

async function releaseWakeLock() {
  const sentinel = wakeLockSentinel;
  wakeLockSentinel = null;

  if (!sentinel) {
    return;
  }

  try {
    await sentinel.release();
  } catch {
    // Ignore release errors when the browser has already dropped the lock.
  }
}

async function requestFullScreen() {
  if (!isFullScreenSupported) {
    return;
  }

  try {
    await screenView.requestFullscreen({ navigationUI: "hide" });
  } catch {
    // Mobile browsers can reject fullscreen while still showing the full viewport.
  }
}

async function exitFullScreen() {
  if (!document.fullscreenElement || !document.exitFullscreen) {
    return;
  }

  try {
    await document.exitFullscreen();
  } catch {
    // The edit flow should still work if fullscreen exit is denied.
  }
}

async function toggleFullScreen() {
  if (document.fullscreenElement === screenView) {
    await exitFullScreen();
  } else {
    await requestFullScreen();
  }
}

async function requestLandscapeOrientation() {
  if (!screen.orientation?.lock) {
    return;
  }

  try {
    await screen.orientation.lock("landscape");
  } catch {
    // Orientation locking is intentionally best-effort across mobile browsers.
  }
}

function hideControls() {
  clearTimeout(controlsTimer);
  controlsTimer = 0;
  screenView.classList.remove("show-controls");
}

function showControls() {
  screenView.classList.add("show-controls");
  clearTimeout(controlsTimer);
  controlsTimer = setTimeout(() => {
    screenView.classList.remove("show-controls");
    controlsTimer = 0;
  }, 3000);
}

async function enterDisplay(rawMessage) {
  const message = normalizeMessage(rawMessage).slice(0, MAX_MESSAGE_LENGTH);
  if (!message) {
    return;
  }

  clearShareFeedback();
  writeCachedMessage(message);
  applySignColor(getSelectedColor());
  signText.innerHTML = renderInlineMarkdown(message);
  isScrolling = false;
  setPaused(false);
  setupView.hidden = true;
  screenView.hidden = false;
  document.body.classList.add("is-displaying");
  syncFullScreenUi();

  scheduleFit();
  showControls();
  requestWakeLock();
  await requestFullScreen();
  await requestLandscapeOrientation();
  scheduleFit();
}

async function exitDisplay() {
  hideControls();
  screen.orientation?.unlock?.();
  await releaseWakeLock();
  await exitFullScreen();

  screenView.hidden = true;
  setupView.hidden = false;
  document.body.classList.remove("is-displaying");
  isScrolling = false;
  setPaused(false);
  setRotated(false);
  cancelAnimationFrame(fitFrame);
  syncFullScreenUi();
  input.focus();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = normalizeMessage(input.value);

  if (message) {
    enterDisplay(message);
  }
});

input.addEventListener("input", () => {
  writeCachedMessage(input.value);
  setStartState();
});

input.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    form.requestSubmit();
  }
});

clearButton.addEventListener("click", () => {
  input.value = "";
  writeCachedMessage("");
  clearShareFeedback();
  setStartState();
  input.focus();
});

shareButton.addEventListener("click", async () => {
  const message = normalizeMessage(input.value);
  if (!message) {
    return;
  }

  const url = buildShareUrl({
    baseUrl: window.location.href,
    message,
    color: getSelectedColor(),
    speed: getSelectedSpeed(),
    play: false,
  });

  const copied = await copyTextToClipboard(url);
  showShareFeedback(copied ? "Link copied" : "Copy failed", copied);
});

colorInputs.forEach((colorInput) => {
  colorInput.addEventListener("change", () => {
    const color = getSelectedColor();
    applySignColor(color);
    writeCachedColor(color);
  });
});

speedDownButton.addEventListener("click", () => {
  const nextSpeed = setSelectedSpeed(
    getAdjacentMarqueeSpeed(getSelectedSpeed(), -1),
  );
  writeCachedSpeed(nextSpeed);
});

speedUpButton.addEventListener("click", () => {
  const nextSpeed = setSelectedSpeed(
    getAdjacentMarqueeSpeed(getSelectedSpeed(), 1),
  );
  writeCachedSpeed(nextSpeed);
});

screenView.addEventListener("click", (event) => {
  if (event.target.closest(".screen-toolbar")) {
    return;
  }

  if (screenView.classList.contains("show-controls")) {
    hideControls();
  } else {
    showControls();
  }
});

screenToolbar.addEventListener("click", (event) => {
  if (event.target.closest("[data-edit-button]")) {
    return;
  }

  showControls();
});

pauseButton.addEventListener("click", () => {
  if (!isScrolling) {
    return;
  }

  setPaused(!isPaused);
});

liveSpeedButton.addEventListener("click", () => {
  const nextSpeed = setSelectedSpeed(getNextMarqueeSpeed(getSelectedSpeed()));
  writeCachedSpeed(nextSpeed);
});

rotateButton.addEventListener("click", () => {
  setRotated(!isRotated);
});

fullScreenButton.addEventListener("click", () => {
  toggleFullScreen();
});

editButton.addEventListener("click", exitDisplay);

document.addEventListener("fullscreenchange", () => {
  syncFullScreenUi();
  scheduleFit();
});

document.addEventListener("visibilitychange", () => {
  if (!screenView.hidden && document.visibilityState === "visible") {
    requestWakeLock();
  }
});

window.addEventListener("keydown", (event) => {
  if (screenView.hidden || event.isComposing) {
    return;
  }

  if (
    event.target instanceof Element &&
    event.target.closest("input, textarea, select, [contenteditable]")
  ) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    exitDisplay();
    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  if (event.code === "Space") {
    if (event.target instanceof Element && event.target.closest("button")) {
      return;
    }

    event.preventDefault();
    if (isScrolling) {
      setPaused(!isPaused);
      showControls();
    }
    return;
  }

  if (event.key === "ArrowUp" || event.key === "ArrowRight") {
    event.preventDefault();
    const nextSpeed = setSelectedSpeed(
      getAdjacentMarqueeSpeed(getSelectedSpeed(), 1),
    );
    writeCachedSpeed(nextSpeed);
    showControls();
    return;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
    event.preventDefault();
    const nextSpeed = setSelectedSpeed(
      getAdjacentMarqueeSpeed(getSelectedSpeed(), -1),
    );
    writeCachedSpeed(nextSpeed);
    showControls();
    return;
  }

  if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    setRotated(!isRotated);
    showControls();
  }
});

window.addEventListener("resize", handleViewportChange);
window.visualViewport?.addEventListener("resize", handleViewportChange);
window.addEventListener("orientationchange", handleViewportChange);
document.fonts?.ready.then(scheduleFit);

new ResizeObserver(scheduleFit).observe(signArea);

const shared = parseShareParams(window.location.search);
const initialMessage = (shared.message ?? readCachedMessage()).slice(
  0,
  MAX_MESSAGE_LENGTH,
);
const initialColor = shared.color ?? resolveSignColor(readCachedColor());
const initialSpeed =
  shared.speed ?? resolveMarqueeSpeed(readCachedSpeed() || undefined);

input.value = initialMessage;
colorInputs.forEach((colorInput) => {
  colorInput.checked = colorInput.value === initialColor;
});
applySignColor(initialColor);
setSelectedSpeed(initialSpeed);
setStartState();
syncFullScreenUi();

if (shared.message && shared.play) {
  enterDisplay(shared.message);
}
