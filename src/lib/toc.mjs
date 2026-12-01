// Table of contents for long reading pages: the level-two headings of rendered HTML, in order.
// Headings without an id cannot be linked and are left out.

const strip = (html) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

/** @returns {{ id: string, text: string }[]} */
export function headingsOf(html) {
  const out = [];
  for (const m of (html ?? '').matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)) out.push({ id: m[1], text: strip(m[2]) });
  return out;
}

/** A table of contents is shown only when a page has at least this many sections (two: a short guide still gets its list). */
export const TOC_MIN = 2;
