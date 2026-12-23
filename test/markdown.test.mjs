import assert from "node:assert/strict";
import test from "node:test";

import {
  escapeHtml,
  renderInlineMarkdown,
} from "../src/markdown.mjs";

test("escapeHtml converts user HTML into display text", () => {
  assert.equal(
    escapeHtml(`<script>alert("x")</script>`),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
  );
});

test("renderInlineMarkdown supports LED-friendly inline markdown", () => {
  assert.equal(
    renderInlineMarkdown("**BOLD** _ITALIC_ ~~OLD~~ `CODE`"),
    "<strong>BOLD</strong> <em>ITALIC</em> <s>OLD</s> <code>CODE</code>",
  );
});

test("renderInlineMarkdown displays link labels without making the sign navigable", () => {
  assert.equal(
    renderInlineMarkdown("[HOME](https://example.com)"),
    '<span class="md-link">HOME</span>',
  );
});

test("renderInlineMarkdown collapses line breaks into a single marquee line", () => {
  assert.equal(renderInlineMarkdown("첫 줄\n둘째 줄"), "첫 줄 둘째 줄");
});

test("renderInlineMarkdown escapes HTML before applying markdown", () => {
  assert.equal(
    renderInlineMarkdown("<script>alert(1)</script> **OK**"),
    "&lt;script&gt;alert(1)&lt;/script&gt; <strong>OK</strong>",
  );
});

test("escapeHtml escapes all five HTML special characters", () => {
  assert.equal(
    escapeHtml(`Tom & "Jerry" <'1'>`),
    "Tom &amp; &quot;Jerry&quot; &lt;&#39;1&#39;&gt;",
  );
  assert.equal(escapeHtml(null), "");
});

test("renderInlineMarkdown preserves user text that resembles internal tokens", () => {
  const userText = `${String.fromCharCode(0xe000)}99${String.fromCharCode(0xe001)}`;

  assert.equal(
    renderInlineMarkdown(`${userText} **OK**`),
    `${userText} <strong>OK</strong>`,
  );
});

test("renderInlineMarkdown prevents PUA token collision with index 0 and nested tokens", () => {
  const collisionZero = "\uE0000\uE001";
  const collisionOne = "\uE0001\uE001";
  const extendedSentinel = "\uE000\uE0020\uE001\uE003";

  assert.equal(
    renderInlineMarkdown(`${collisionZero} **OK**`),
    `${collisionZero} <strong>OK</strong>`,
  );
  assert.equal(
    renderInlineMarkdown(`${collisionZero} ${collisionOne} **OK** _HI_`),
    `${collisionZero} ${collisionOne} <strong>OK</strong> <em>HI</em>`,
  );
  assert.equal(
    renderInlineMarkdown(`${extendedSentinel} **OK**`),
    `${extendedSentinel} <strong>OK</strong>`,
  );
  assert.equal(
    renderInlineMarkdown(`**${collisionZero}**`),
    `<strong>${collisionZero}</strong>`,
  );
});

test("renderInlineMarkdown preserves snake_case identifiers while formatting standalone underscores", () => {
  assert.equal(renderInlineMarkdown("my_var_name"), "my_var_name");
  assert.equal(renderInlineMarkdown("led_screen_app"), "led_screen_app");
  assert.equal(renderInlineMarkdown("foo__bar__baz"), "foo__bar__baz");
  assert.equal(renderInlineMarkdown("한글_테스트_문자"), "한글_테스트_문자");
  assert.equal(renderInlineMarkdown("_foo_bar foo_bar_"), "_foo_bar foo_bar_");
  assert.equal(
    renderInlineMarkdown("_ITALIC_ _강조_ __BOLD__ (__굵게__)"),
    "<em>ITALIC</em> <em>강조</em> <strong>BOLD</strong> (<strong>굵게</strong>)",
  );
});

test("renderInlineMarkdown supports backslash escapes before inline formatting", () => {
  assert.equal(renderInlineMarkdown("\\*literal\\*"), "*literal*");
  assert.equal(renderInlineMarkdown("\\_x\\_"), "_x_");
  assert.equal(renderInlineMarkdown("\\`code\\`"), "`code`");
  assert.equal(renderInlineMarkdown("\\~~strike\\~~"), "~~strike~~");
  assert.equal(
    renderInlineMarkdown("\\[HOME\\](https://example.com)"),
    "[HOME](https://example.com)",
  );
  assert.equal(renderInlineMarkdown("\\\\*italic*"), "\\<em>italic</em>");
  assert.equal(
    renderInlineMarkdown("**\\*bold\\***"),
    "<strong>*bold*</strong>",
  );
});
