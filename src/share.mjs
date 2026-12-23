import {
  MARQUEE_SPEED_PRESETS,
  SIGN_COLOR_PRESETS,
  normalizeMessage,
  resolveMarqueeSpeed,
  resolveSignColorPreset,
} from "./fitText.mjs";

export const MAX_MESSAGE_LENGTH = 120;

function getParam(params, primary, fallback) {
  const primaryValue = params.get(primary);
  if (primaryValue !== null && primaryValue.trim() !== "") {
    return primaryValue;
  }
  return params.get(fallback);
}

function findSignColorValue(value) {
  const normalized = String(value ?? "").trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  const preset = SIGN_COLOR_PRESETS.find(
    (entry) =>
      entry.value.toLowerCase() === normalized ||
      entry.name.toLowerCase() === normalized,
  );

  return preset ? preset.value : null;
}

export function parseShareParams(search) {
  const params =
    search instanceof URLSearchParams
      ? search
      : new URLSearchParams(String(search ?? ""));

  const rawMessage = getParam(params, "m", "msg");
  const normalizedMessage =
    rawMessage === null ? "" : normalizeMessage(rawMessage);
  const message = normalizedMessage
    ? normalizedMessage.slice(0, MAX_MESSAGE_LENGTH)
    : null;

  const rawColor = getParam(params, "c", "color");
  const color = rawColor === null ? null : findSignColorValue(rawColor);

  const rawSpeed = getParam(params, "s", "speed");
  let speed = null;
  if (rawSpeed !== null && rawSpeed.trim() !== "") {
    const parsedSpeed = Number(rawSpeed);
    if (MARQUEE_SPEED_PRESETS.includes(parsedSpeed)) {
      speed = parsedSpeed;
    }
  }

  const rawPlay = params.get("play")?.trim().toLowerCase() ?? "";
  const play = rawPlay === "1" || rawPlay === "true";

  return {
    message,
    color,
    speed,
    play,
  };
}

export function buildShareUrl({
  baseUrl,
  message,
  color,
  speed,
  play = false,
}) {
  const url = new URL(baseUrl);
  url.search = "";
  url.hash = "";

  const normalizedMessage = normalizeMessage(message).slice(
    0,
    MAX_MESSAGE_LENGTH,
  );
  if (normalizedMessage) {
    url.searchParams.set("m", normalizedMessage);
  }

  url.searchParams.set("c", resolveSignColorPreset(color).name);
  url.searchParams.set("s", String(resolveMarqueeSpeed(speed)));

  if (play) {
    url.searchParams.set("play", "1");
  }

  return url.toString();
}
