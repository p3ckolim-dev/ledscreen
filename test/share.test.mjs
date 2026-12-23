import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_MESSAGE_LENGTH,
  buildShareUrl,
  parseShareParams,
} from "../src/share.mjs";

test("MAX_MESSAGE_LENGTH is 120 characters", () => {
  assert.equal(MAX_MESSAGE_LENGTH, 120);
});

test("parseShareParams parses valid short query parameters", () => {
  assert.deepEqual(parseShareParams("?m=Hello+LED&c=cyan&s=2&play=1"), {
    message: "Hello LED",
    color: "#26f1ff",
    speed: 2,
    play: true,
  });
});

test("parseShareParams handles empty, missing, and URLSearchParams inputs", () => {
  assert.deepEqual(parseShareParams(""), {
    message: null,
    color: null,
    speed: null,
    play: false,
  });
  assert.deepEqual(parseShareParams(), {
    message: null,
    color: null,
    speed: null,
    play: false,
  });

  const params = new URLSearchParams({
    m: "  오늘도 화이팅  ",
    c: "#FF4FD8",
    s: "1.5",
    play: "TRUE",
  });
  assert.deepEqual(parseShareParams(params), {
    message: "오늘도 화이팅",
    color: "#ff4fd8",
    speed: 1.5,
    play: true,
  });
});

test("parseShareParams supports fallback parameter names and prioritizes short keys", () => {
  assert.deepEqual(
    parseShareParams("?msg=Fallback&color=Amber&speed=0.8&play=true"),
    {
      message: "Fallback",
      color: "#ffc247",
      speed: 0.8,
      play: true,
    },
  );

  assert.deepEqual(
    parseShareParams("?m=Primary&msg=Secondary&c=red&color=cyan&s=3&speed=1"),
    {
      message: "Primary",
      color: "#ff2d2d",
      speed: 3,
      play: false,
    },
  );
});

test("parseShareParams rejects unknown colors, invalid speeds, whitespace messages, and non-truthy play values", () => {
  assert.deepEqual(
    parseShareParams("?m=%20%20%0A%20&c=blue&s=7&play=0"),
    {
      message: null,
      color: null,
      speed: null,
      play: false,
    },
  );

  assert.deepEqual(
    parseShareParams("?c=%23123456&s=abc&play=yes"),
    {
      message: null,
      color: null,
      speed: null,
      play: false,
    },
  );
});

test("parseShareParams normalizes line breaks and slices messages to MAX_MESSAGE_LENGTH", () => {
  const longMessage = `  ${"가".repeat(MAX_MESSAGE_LENGTH + 25)}  `;
  const parsed = parseShareParams(new URLSearchParams({ m: longMessage }));

  assert.equal(parsed.message.length, MAX_MESSAGE_LENGTH);
  assert.equal(parsed.message, "가".repeat(MAX_MESSAGE_LENGTH));

  const multiline = parseShareParams(new URLSearchParams({ m: "첫 줄\r\n둘째 줄" }));
  assert.equal(multiline.message, "첫 줄\n둘째 줄");
});

test("buildShareUrl strips existing search/hash and builds canonical share URLs", () => {
  const url = buildShareUrl({
    baseUrl: "https://p3ckolim-dev.github.io/ledscreen/?old=1#section",
    message: "  **오늘도** 화이팅!  ",
    color: "#26F1FF",
    speed: 2,
    play: true,
  });

  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.origin, "https://p3ckolim-dev.github.io");
  assert.equal(parsedUrl.pathname, "/ledscreen/");
  assert.equal(parsedUrl.hash, "");
  assert.equal(parsedUrl.searchParams.get("old"), null);
  assert.equal(parsedUrl.searchParams.get("m"), "**오늘도** 화이팅!");
  assert.equal(parsedUrl.searchParams.get("c"), "cyan");
  assert.equal(parsedUrl.searchParams.get("s"), "2");
  assert.equal(parsedUrl.searchParams.get("play"), "1");
});

test("buildShareUrl omits empty messages and false play flag while falling back invalid presets", () => {
  const url = buildShareUrl({
    baseUrl: "https://example.com/ledscreen/",
    message: "   \n  ",
    color: "not-a-color",
    speed: 99,
  });

  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.searchParams.has("m"), false);
  assert.equal(parsedUrl.searchParams.get("c"), "lime");
  assert.equal(parsedUrl.searchParams.get("s"), "3");
  assert.equal(parsedUrl.searchParams.has("play"), false);
});

test("buildShareUrl slices overly long messages and round-trips cleanly with parseShareParams", () => {
  const rawMessage = `**응원** ${"A&B=1#".repeat(30)}`;
  const url = buildShareUrl({
    baseUrl: "https://example.com/ledscreen/?stale=1#top",
    message: rawMessage,
    color: "PINK",
    speed: "1.5",
    play: true,
  });

  const roundTrip = parseShareParams(new URL(url).search);
  assert.equal(roundTrip.message.length, MAX_MESSAGE_LENGTH);
  assert.equal(roundTrip.message, rawMessage.slice(0, MAX_MESSAGE_LENGTH));
  assert.equal(roundTrip.color, "#ff4fd8");
  assert.equal(roundTrip.speed, 1.5);
  assert.equal(roundTrip.play, true);
});
