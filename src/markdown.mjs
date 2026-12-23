function createTokenDelimiters(text) {
  let start = "\uE000";
  while (text.includes(start)) {
    start += start.slice(1) || "\uE002";
  }

  let end = "\uE001";
  while (text.includes(end)) {
    end += end.slice(1) || "\uE003";
  }

  return { start, end };
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stashToken(tokens, delimiters, html) {
  const index = tokens.length;
  tokens.push(html);
  return `${delimiters.start}${index}${delimiters.end}`;
}

function restoreTokens(value, tokens, delimiters) {
  if (tokens.length === 0) {
    return value;
  }

  const patternSource = `${delimiters.start}(\\d+)${delimiters.end}`;

  const expand = (input) =>
    input.replace(new RegExp(patternSource, "g"), (match, index) => {
      const token = tokens[Number(index)];
      if (token === undefined) {
        return match;
      }
      return token.includes(delimiters.start) ? expand(token) : token;
    });

  return expand(value);
}

function applyInlineRule(value, tokens, delimiters, pattern, render) {
  return value.replace(pattern, (...args) => {
    const match = args[0];
    const html = render(...args);

    return html === match ? match : stashToken(tokens, delimiters, html);
  });
}

export function renderInlineMarkdown(value) {
  const tokens = [];
  let html = escapeHtml(value).replace(/\r\n?/g, "\n").replace(/\n+/g, " ");
  const delimiters = createTokenDelimiters(html);

  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /\\([\\`*_~[\]])/g,
    (_, escaped) => escaped,
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /`([^`]+)`/g,
    (_, content) => {
      return `<code>${content}</code>`;
    },
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /\[([^\][]+)\]\(([^)\s]+)\)/g,
    (_, label) => {
      return `<span class="md-link">${label}</span>`;
    },
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /~~([^~]+)~~/g,
    (_, content) => {
      return `<s>${content}</s>`;
    },
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /\*\*([^*]+)\*\*/g,
    (_, content) => {
      return `<strong>${content}</strong>`;
    },
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /(?<![\p{L}\p{N}_])__([^_]+)__(?![\p{L}\p{N}_])/gu,
    (_, content) => {
      return `<strong>${content}</strong>`;
    },
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /\*([^*]+)\*/g,
    (_, content) => {
      return `<em>${content}</em>`;
    },
  );
  html = applyInlineRule(
    html,
    tokens,
    delimiters,
    /(?<![\p{L}\p{N}_])_([^_]+)_(?![\p{L}\p{N}_])/gu,
    (_, content) => {
      return `<em>${content}</em>`;
    },
  );

  return restoreTokens(html, tokens, delimiters);
}
