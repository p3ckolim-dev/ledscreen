import assert from "node:assert/strict";
import test from "node:test";

import {
  COLOR_CACHE_KEY,
  MESSAGE_CACHE_KEY,
  SPEED_CACHE_KEY,
  readCachedColor,
  readCachedMessage,
  readCachedSpeed,
  writeCachedColor,
  writeCachedMessage,
  writeCachedSpeed,
} from "../src/preferences.mjs";

function createMemoryStorage() {
  const values = new Map();

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    removeItem(key) {
      values.delete(key);
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

test("writeCachedMessage stores the previous message in local storage", () => {
  const storage = createMemoryStorage();

  writeCachedMessage("오늘도 파이팅", storage);

  assert.equal(storage.getItem(MESSAGE_CACHE_KEY), "오늘도 파이팅");
  assert.equal(readCachedMessage(storage), "오늘도 파이팅");
});

test("writeCachedMessage clears the cached message when the input is empty", () => {
  const storage = createMemoryStorage();
  storage.setItem(MESSAGE_CACHE_KEY, "OLD");

  writeCachedMessage("", storage);

  assert.equal(storage.getItem(MESSAGE_CACHE_KEY), null);
  assert.equal(readCachedMessage(storage), "");
});

test("message cache helpers tolerate unavailable storage", () => {
  const blockedStorage = {
    getItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };

  assert.equal(readCachedMessage(blockedStorage), "");
  assert.doesNotThrow(() => writeCachedMessage("문구", blockedStorage));
});

test("writeCachedColor stores the selected color in local storage", () => {
  const storage = createMemoryStorage();

  writeCachedColor("cyan", storage);

  assert.equal(storage.getItem(COLOR_CACHE_KEY), "cyan");
  assert.equal(readCachedColor(storage), "cyan");
});

test("writeCachedColor clears the cached color when the value is empty", () => {
  const storage = createMemoryStorage();
  storage.setItem(COLOR_CACHE_KEY, "amber");

  writeCachedColor("", storage);

  assert.equal(storage.getItem(COLOR_CACHE_KEY), null);
  assert.equal(readCachedColor(storage), "");
});

test("color cache helpers tolerate unavailable storage", () => {
  const blockedStorage = {
    getItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };

  assert.equal(readCachedColor(blockedStorage), "");
  assert.doesNotThrow(() => writeCachedColor("pink", blockedStorage));
});

test("writeCachedSpeed stores the selected speed as a string in local storage", () => {
  const storage = createMemoryStorage();

  writeCachedSpeed(1.5, storage);

  assert.equal(storage.getItem(SPEED_CACHE_KEY), "1.5");
  assert.equal(readCachedSpeed(storage), "1.5");
});

test("writeCachedSpeed clears the cached speed when the value is empty", () => {
  const storage = createMemoryStorage();
  storage.setItem(SPEED_CACHE_KEY, "2");

  writeCachedSpeed("", storage);

  assert.equal(storage.getItem(SPEED_CACHE_KEY), null);
  assert.equal(readCachedSpeed(storage), "");
});

test("speed cache helpers tolerate unavailable storage", () => {
  const blockedStorage = {
    getItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
  };

  assert.equal(readCachedSpeed(blockedStorage), "");
  assert.doesNotThrow(() => writeCachedSpeed(3, blockedStorage));
});
