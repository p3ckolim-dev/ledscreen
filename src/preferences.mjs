export const MESSAGE_CACHE_KEY = "ledscreen:last-message";
export const COLOR_CACHE_KEY = "ledscreen:last-color";
export const SPEED_CACHE_KEY = "ledscreen:last-speed";

function resolveStorage(storage) {
  if (storage) {
    return storage;
  }

  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function readCachedValue(key, storage) {
  try {
    const value = resolveStorage(storage)?.getItem(key);
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}

function writeCachedValue(key, rawValue, storage) {
  try {
    const targetStorage = resolveStorage(storage);

    if (!targetStorage) {
      return;
    }

    const value = String(rawValue ?? "");

    if (value.length === 0) {
      targetStorage.removeItem(key);
      return;
    }

    targetStorage.setItem(key, value);
  } catch {
    // Private browsing or blocked storage should not prevent the sign from working.
  }
}

export function readCachedMessage(storage) {
  return readCachedValue(MESSAGE_CACHE_KEY, storage);
}

export function writeCachedMessage(message, storage) {
  writeCachedValue(MESSAGE_CACHE_KEY, message, storage);
}

export function readCachedColor(storage) {
  return readCachedValue(COLOR_CACHE_KEY, storage);
}

export function writeCachedColor(color, storage) {
  writeCachedValue(COLOR_CACHE_KEY, color, storage);
}

export function readCachedSpeed(storage) {
  return readCachedValue(SPEED_CACHE_KEY, storage);
}

export function writeCachedSpeed(speed, storage) {
  writeCachedValue(SPEED_CACHE_KEY, speed, storage);
}
