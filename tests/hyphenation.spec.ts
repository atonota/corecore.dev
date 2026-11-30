// Only long words may hyphenate: with hyphenate-limit-chars 12 5 5 a word needs twelve
// characters, so no word of ten letters or fewer (with or without punctuation) breaks.
import { expect, test } from '@playwright/test';
import { PAGES, open } from './helpers';

const GERMAN = PAGES.filter((p) => p === 'de' || p.startsWith('de/'));

async function shortWordBreaks(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || el.closest('script, style, svg, .sr-only, pre')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const text = node.textContent || '';
      const re = /[^\s\-–]+/g;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        const letters = m[0].replace(/[^\p{L}]/gu, '').length;
        if (letters === 0 || letters > 10) continue;
        const range = document.createRange();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0);
        if (rects.length > 1 && new Set(rects.map((r) => Math.round(r.top))).size > 1) out.push(`${el.tagName.toLowerCase()} "${m[0]}"`);
      }
    }
    return out;
  });
}

test('no German word of ten letters or fewer is hyphenated at 320 px', async ({ page, browserName }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const problems: string[] = [];
  for (const path of GERMAN) {
    await open(page, path);
    for (const hit of await shortWordBreaks(page)) problems.push(`/${path}: ${hit}`);
  }
  const support = await page.evaluate(() => ({
    limitChars: CSS.supports('hyphenate-limit-chars', '12 5 5'),
    webkitBefore: CSS.supports('-webkit-hyphenate-limit-before', '5'),
  }));
  testInfo.annotations.push({ type: 'hyphenation', description: `${browserName}: ${JSON.stringify(support)}, ${problems.length} short-word breaks` });
  console.log(`[${browserName}] hyphenation support ${JSON.stringify(support)}; short-word breaks: ${problems.length}`);
  expect(problems).toEqual([]);
});
