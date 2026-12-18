/**
 * Lightweight client-side Markdown -> HTML for live preview (and browser mock).
 * Full-fidelity parsing stays in Rust (`parse_markdown`), used for the
 * "preview" mode and document metadata (outline / backlinks / word count).
 */

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Inline formatting: code, bold, italic, strike, highlight, wiki links, links. */
export function renderInline(src: string): string {
  // Protect inline code spans first so their content isn't formatted.
  const codes: string[] = [];
  let s = escapeHtml(src).replace(/`([^`]+)`/g, (_m, code: string) => {
    codes.push(`<code>${code}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = s
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, (_m, target: string, label: string) =>
      `<a href="wiki://${encodeURIComponent(target.trim())}">${label.trim()}</a>`)
    .replace(/\[\[([^\]]+)\]\]/g, (_m, target: string) =>
      `<a href="wiki://${encodeURIComponent(target.trim())}">${target.trim()}</a>`)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/~~([^~]+)~~/g, "<del>$1</del>")
    .replace(/==([^=]+)==/g, "<mark>$1</mark>");
  return s.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codes[Number(i)] ?? "");
}

function renderBlock(block: string, headingAnchor?: string): string {
  const trimmed = block.trim();
  if (!trimmed) return "";

  // fenced code block
  if (/^```/.test(trimmed)) {
    const body = trimmed.replace(/^```[^\n]*\n?/, "").replace(/```$/, "");
    return `<pre><code>${escapeHtml(body)}</code></pre>`;
  }

  // heading (single-line block)
  const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
  if (heading && !trimmed.includes("\n")) {
    const level = heading[1].length;
    const id = headingAnchor ? ` id="${headingAnchor}"` : "";
    return `<h${level}${id}>${renderInline(heading[2])}</h${level}>`;
  }

  // blockquote
  if (/^>\s?/.test(trimmed)) {
    const inner = trimmed
      .split("\n")
      .map((l) => l.replace(/^>\s?/, ""))
      .map(renderInline)
      .join("<br/>");
    return `<blockquote>${inner}</blockquote>`;
  }

  const lines = trimmed.split("\n");

  // task list
  if (lines.some((l) => /^\s*[-*]\s+\[[ xX]\]\s/.test(l))) {
    const items = lines
      .map((l) => l.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => {
        const done = m[1].toLowerCase() === "x";
        return `<li class="task ${done ? "done" : ""}"><span class="task-check ${done ? "done" : ""}">${done ? "✓" : ""}</span><span class="task-text">${renderInline(m[2])}</span></li>`;
      });
    return `<ul class="tasks">${items.join("")}</ul>`;
  }

  // unordered list
  if (lines.some((l) => /^\s*[-*+]\s+/.test(l))) {
    const items = lines
      .filter((l) => /^\s*[-*+]\s+/.test(l))
      .map((l) => `<li>${renderInline(l.replace(/^\s*[-*+]\s+/, ""))}</li>`);
    return `<ul>${items.join("")}</ul>`;
  }

  // ordered list
  if (lines.some((l) => /^\s*\d+\.\s+/.test(l))) {
    const items = lines
      .filter((l) => /^\s*\d+\.\s+/.test(l))
      .map((l) => `<li>${renderInline(l.replace(/^\s*\d+\.\s+/, ""))}</li>`);
    return `<ol>${items.join("")}</ol>`;
  }

  // horizontal rule
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return "<hr/>";

  // paragraph
  return `<p>${renderInline(trimmed).replace(/\n/g, "<br/>")}</p>`;
}

/** Render a whole markdown document (blocks separated by blank lines). */
export function renderMarkdownClient(md: string): string {
  let headingIndex = 0;
  return md
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => {
      const isHeading = /^(#{1,6})\s+.*$/m.test(block.trim()) && !block.trim().includes("\n");
      const anchor = isHeading ? `h${headingIndex++}` : undefined;
      return renderBlock(block, anchor);
    })
    .join("");
}
