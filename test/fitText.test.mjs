import assert from "node:assert/strict";
import test from "node:test";

import * as fitTextModule from "../src/fitText.mjs";
import {
  DEFAULT_MARQUEE_SPEED,
  DEFAULT_SIGN_COLOR,
  findLargestFittingFontSize,
  fitHorizontalTextToContainer,
  getAdjacentMarqueeSpeed,
  getNextMarqueeSpeed,
  normalizeMessage,
  resolveMarqueeSpeed,
  resolveSignColor,
  resolveSignColorPreset,
} from "../src/fitText.mjs";

test("findLargestFittingFontSize returns the largest size accepted by the fit predicate", () => {
  const result = findLargestFittingFontSize({
    min: 8,
    max: 220,
    fits: (size) => size <= 137,
  });

  assert.equal(result, 137);
});

test("findLargestFittingFontSize keeps the configured minimum when nothing fits", () => {
  const result = findLargestFittingFontSize({
    min: 12,
    max: 72,
    fits: () => false,
  });

  assert.equal(result, 12);
});

test("normalizeMessage trims outside whitespace while preserving meaningful line breaks", () => {
  assert.equal(normalizeMessage("  LED 켜줘  "), "LED 켜줘");
  assert.equal(normalizeMessage("  첫 줄\n둘째 줄  "), "첫 줄\n둘째 줄");
  assert.equal(normalizeMessage("  \n  "), "");
});

test("fitHorizontalTextToContainer maximizes text size against sign height", () => {
  const textElement = {
    style: {},
    scrollWidth: 280,
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const containerElement = { clientWidth: 360, clientHeight: 96 };

  const result = fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 200,
  });

  assert.equal(result.fontSize, 96);
  assert.equal(result.shouldScroll, false);
  assert.equal(textElement.style.fontSize, "96px");
});

test("fitHorizontalTextToContainer scrolls horizontally at the default 3x speed", () => {
  const textElement = {
    style: {},
    scrollWidth: 920,
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const containerElement = { clientWidth: 320, clientHeight: 80 };

  const result = fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 180,
  });

  assert.equal(result.fontSize, 80);
  assert.equal(result.shouldScroll, true);
  assert.equal(result.direction, "left");
  assert.equal(result.overflowWidth, 920);
  assert.equal(textElement.style.animationDuration, "4.8s");
  assert.equal(textElement.style["--marquee-start"], "320px");
  assert.equal(textElement.style["--marquee-end"], "-920px");
});

test("fitHorizontalTextToContainer applies marquee speed multipliers", () => {
  const textElement = {
    style: {},
    scrollWidth: 920,
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const containerElement = { clientWidth: 320, clientHeight: 80 };

  fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 180,
    speed: 1,
  });
  assert.equal(textElement.style.animationDuration, "14.4s");

  fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 180,
    speed: 0.8,
  });
  assert.equal(textElement.style.animationDuration, "18s");

  fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 180,
    speed: 3,
  });
  assert.equal(textElement.style.animationDuration, "4.8s");
});

test("fitHorizontalTextToContainer shrinks short overflow text instead of scrolling", () => {
  const textElement = {
    style: {},
    get scrollWidth() {
      return Number.parseInt(this.style.fontSize, 10) * 4;
    },
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const containerElement = { clientWidth: 320, clientHeight: 100 };

  const result = fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 200,
  });

  assert.equal(result.fontSize, 80);
  assert.equal(result.shouldScroll, false);
  assert.equal(textElement.style.fontSize, "80px");
});

test("fitHorizontalTextToContainer keeps tall text and scrolls when width fitting would be tiny", () => {
  const textElement = {
    style: {},
    get scrollWidth() {
      return Number.parseInt(this.style.fontSize, 10) * 20;
    },
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const containerElement = { clientWidth: 320, clientHeight: 100 };

  const result = fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 200,
  });

  assert.equal(result.fontSize, 100);
  assert.equal(result.shouldScroll, true);
});

test("fitHorizontalTextToContainer caps very long marquee duration at the default 3x speed", () => {
  const textElement = {
    style: {},
    scrollWidth: 12000,
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const containerElement = { clientWidth: 844, clientHeight: 370 };

  fitHorizontalTextToContainer({
    textElement,
    containerElement,
    min: 12,
    max: 600,
  });

  assert.equal(textElement.style.animationDuration, "16s");
});

test("resolveSignColor defaults to lime and only accepts known sign colors", () => {
  assert.equal(DEFAULT_SIGN_COLOR, "#b7ff00");
  assert.equal(resolveSignColor(), "#b7ff00");
  assert.equal(resolveSignColor("#26f1ff"), "#26f1ff");
  assert.equal(resolveSignColor("#123456"), "#b7ff00");
});

test("resolveSignColorPreset returns explicit mobile-safe color variables", () => {
  assert.deepEqual(resolveSignColorPreset("#26f1ff"), {
    name: "cyan",
    value: "#26f1ff",
    rgb: "38, 241, 255",
    contrast: "#050505",
  });
  assert.equal(resolveSignColorPreset("#123456").value, DEFAULT_SIGN_COLOR);
});

test("resolveMarqueeSpeed defaults to 3x and only accepts known speeds", () => {
  assert.equal(DEFAULT_MARQUEE_SPEED, 3);
  assert.equal(resolveMarqueeSpeed(), 3);
  assert.equal(resolveMarqueeSpeed("0.8"), 0.8);
  assert.equal(resolveMarqueeSpeed("1.5"), 1.5);
  assert.equal(resolveMarqueeSpeed("7"), 3);
});

test("getAdjacentMarqueeSpeed steps through speed presets without leaving bounds", () => {
  assert.equal(getAdjacentMarqueeSpeed(2, -1), 1.5);
  assert.equal(getAdjacentMarqueeSpeed(2, 1), 3);
  assert.equal(getAdjacentMarqueeSpeed(0.8, -1), 0.8);
  assert.equal(getAdjacentMarqueeSpeed(3, 1), 3);
  assert.equal(getAdjacentMarqueeSpeed("7", -1), 2);
});

test("getNextMarqueeSpeed cycles through presets and wraps around", () => {
  assert.equal(getNextMarqueeSpeed(0.8), 1);
  assert.equal(getNextMarqueeSpeed(1), 1.5);
  assert.equal(getNextMarqueeSpeed(1.5), 2);
  assert.equal(getNextMarqueeSpeed(2), 3);
  assert.equal(getNextMarqueeSpeed(3), 0.8);
  assert.equal(getNextMarqueeSpeed("1.5"), 2);
  assert.equal(getNextMarqueeSpeed("invalid"), 0.8);
  assert.equal(getNextMarqueeSpeed(), 0.8);
});

test("resolveSignColorPreset and resolveSignColor accept preset names and case-insensitive hex", () => {
  assert.equal(resolveSignColorPreset("#26F1FF").name, "cyan");
  assert.equal(resolveSignColorPreset("cyan").value, "#26f1ff");
  assert.equal(resolveSignColorPreset("Cyan").value, "#26f1ff");
  assert.equal(resolveSignColorPreset("  #FF4FD8  ").name, "pink");
  assert.equal(resolveSignColor("Cyan"), "#26f1ff");
  assert.equal(resolveSignColor("#26F1FF"), "#26f1ff");
  assert.equal(resolveSignColor("unknown"), DEFAULT_SIGN_COLOR);
  assert.equal(resolveSignColorPreset(null).name, "lime");
});

test("fitHorizontalTextToContainer caps font size in portrait viewports without altering landscape", () => {
  const portraitText = {
    style: {},
    get scrollWidth() {
      return Number.parseInt(this.style.fontSize, 10) * 6;
    },
    get scrollHeight() {
      return Number.parseInt(this.style.fontSize, 10);
    },
  };
  const portraitResult = fitHorizontalTextToContainer({
    textElement: portraitText,
    containerElement: { clientWidth: 390, clientHeight: 844 },
    min: 4,
    max: 1100,
  });

  assert.equal(portraitResult.fontSize, Math.ceil(390 * 0.9));
  assert.equal(portraitResult.shouldScroll, true);
  assert.equal(portraitText.style.fontSize, `${Math.ceil(390 * 0.9)}px`);

  const squareText = {
    style: {},
    get scrollWidth() {
      return Number.parseInt(this.style.fontSize, 10) * 6;
    },
    get scrollHeight() {
      return Math.round(Number.parseInt(this.style.fontSize, 10) * 0.6);
    },
  };
  const squareResult = fitHorizontalTextToContainer({
    textElement: squareText,
    containerElement: { clientWidth: 300, clientHeight: 300 },
    min: 4,
    max: 1100,
  });

  assert.equal(squareResult.fontSize, Math.ceil(300 * 1.35));
  assert.equal(squareResult.shouldScroll, true);
});

test("fitTextToContainer dead export is removed", () => {
  assert.equal("fitTextToContainer" in fitTextModule, false);
});
