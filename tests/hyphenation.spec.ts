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

// Linux WebKit (GitHub Actions) has no German hyphenation dictionary, and WebKit ignores
// overflow-wrap while hyphens is auto, so long German words pushed pages sideways at 200 % text.
// Simulated here by giving the page a language without a dictionary: the head script must notice
// that hyphenation does not work and switch to the last-resort word break (never break-all).
for (const path of ['de/unternehmen', 'de/trust-center', 'de/kontakt', 'de/rechtliches/datenschutz', 'de/rechtliches/auftragsverarbeitungsvertrag', 'de/sitemap', 'de/unternehmen/hinweisgebersystem']) {
  test(`without a hyphenation dictionary /${path} still fits 320 px at 200 % text`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, path);
    await page.evaluate(() => {
      document.documentElement.lang = 'zz-ZZ';
      document.documentElement.style.fontSize = '200%';
      (window as any).checkHyphenation?.();
    });
    await page.waitForTimeout(50);
    expect(await page.evaluate(() => document.documentElement.classList.contains('no-hyphenation')), 'fallback switched on').toBe(true);
    const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const forced = await page.evaluate(() =>
      Array.from(document.querySelectorAll('body *')).some((el) => {
        const s = getComputedStyle(el);
        return s.wordBreak === 'break-all' || s.overflowWrap === 'anywhere';
      }),
    );
    expect(forced, 'no forced break rules').toBe(false);
  });
}

test('where hyphenation works, the fallback stays off', async ({ page }) => {
  await open(page, 'de/unternehmen');
  expect(await page.evaluate(() => document.documentElement.classList.contains('no-hyphenation'))).toBe(false);
});
