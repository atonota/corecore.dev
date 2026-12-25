import { expect, test } from '@playwright/test';
import { PAGES, SAMPLE_PAGES, VIEWPORTS, label, localeOfPath, open, overlappingControls, pageOverflow, smallText } from './helpers';

// Mobile first: every page is accepted at 320 CSS px first, then the wider widths in order.
for (const path of PAGES) {
  test(`layout ${label(path)}: no page overflow, no text below 14px, one h1, right lang`, async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await open(page, path);
      expect(await pageOverflow(page), `horizontal overflow at ${vp.name}`).toBeLessThanOrEqual(0);
      expect(await smallText(page), `text below 14px at ${vp.name}`).toEqual([]);
      expect(await page.locator('h1').count(), `h1 count at ${vp.name}`).toBe(1);
    }
    const lang = path === '404.html' ? 'de-DE' : localeOfPath(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
  });
}

// German is the longest language: at 320 px no element may be wider than its box
// (scroll containers for tables, code and diagrams are the only exception) and no heading is cut.
for (const path of PAGES.filter((p) => localeOfPath(p) === 'de-DE')) {
  test(`german worst case ${label(path)} at 320`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, path);
    const problems = await page.evaluate(() => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
        if (el.closest('svg, .table-wrap, pre, .sr-only, script, style')) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.display === 'contents') continue;
        if (['auto', 'scroll'].includes(style.overflowX)) continue;
        // A photo's mask (picture) clips its slightly scaled image on purpose (scroll parallax).
        if (el.tagName === 'PICTURE' && style.overflowX === 'clip') continue;
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
          out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${el.scrollWidth}>${el.clientWidth} "${(el.textContent || '').trim().slice(0, 30)}"`);
        }
      }
      for (const h of Array.from(document.querySelectorAll<HTMLElement>('h1, h2, h3, h4'))) {
        const r = h.getBoundingClientRect();
        if (r.width > 0 && (r.right > document.documentElement.clientWidth + 1 || r.left < -1)) out.push(`heading outside the viewport: ${h.textContent}`);
      }
      return out;
    });
    expect(problems).toEqual([]);
  });
}

// Every published page in every language at 320 px with a 200% root font size: first as it
// loads, then with the menu and every submenu open. Nothing may push the page sideways.
for (const path of PAGES) {
  test(`200% root text at 320 px on ${label(path)}, menu closed and open`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, path);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.waitForTimeout(50);
    const problems: string[] = [];
    const closed = await pageOverflow(page);
    if (closed > 0) problems.push(`menu closed: ${closed}px`);
    const toggle = page.locator('.nav-toggle');
    if (await toggle.isVisible()) {
      await toggle.click();
      // Opening one submenu closes the others, so each one is measured on its own.
      const buttons = await page.locator('#site-nav .nav-group-btn').all();
      for (const [i, button] of buttons.entries()) {
        if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
        await page.waitForTimeout(30);
        const wide = await page.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          return Array.from(document.querySelectorAll<HTMLElement>('#site-nav *'))
            .filter((el) => el.getBoundingClientRect().right > vw + 1)
            .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || '').trim().slice(0, 24)}"`);
        });
        for (const w of wide) problems.push(`submenu ${i + 1}: ${w}`);
        const open = await pageOverflow(page);
        if (open > 0) problems.push(`submenu ${i + 1} open: ${open}px`);
      }
    }
    expect(problems).toEqual([]);
  });
}

// The reader may enlarge the root font; the layout reflows instead of scrolling sideways.
for (const path of SAMPLE_PAGES) {
  test(`layout ${label(path)}: 200% root font size and short viewports`, async ({ page }) => {
    for (const vp of [
      { name: '320x568', width: 320, height: 568 },
      { name: '812x375', width: 812, height: 375 },
      { name: '1366x500', width: 1366, height: 500 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await open(page, path);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      await page.waitForTimeout(50);
      expect(await pageOverflow(page), `horizontal overflow at 200% ${vp.name}`).toBeLessThanOrEqual(0);
      expect(await overlappingControls(page), `overlapping controls at 200% ${vp.name}`).toEqual([]);
      // A sticky header must leave most of a short viewport to the content.
      const headerShare = await page.evaluate(() => {
        const header = document.querySelector('.site-header') as HTMLElement;
        const style = getComputedStyle(header);
        if (style.position !== 'sticky' && style.position !== 'fixed') return 0;
        return header.getBoundingClientRect().height / window.innerHeight;
      });
      expect(headerShare, `sticky header share of the viewport at 200% ${vp.name}`).toBeLessThanOrEqual(0.4);
    }
  });
}

// Owner's rule (25 December 2026): on phones a table never scrolls sideways; its rows become a list
// (tests/table-sheet.spec.ts covers the bottom sheet). On wide screens the table is a scroll region.
test('tables at 320 are lists without sideways scrolling; at 1366 they are labelled regions', async ({ page }) => {
  for (const path of ['de/rechtliches/unterauftragsverarbeiter', 'en-gb/resources/licences', 'tr/kaynaklar/lisanslar']) {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, path);
    const wide = page.locator('.table-wrap').first();
    await expect(wide).toHaveAttribute('tabindex', '0');
    await expect(wide).toHaveAttribute('role', 'region');
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, path);
    const wrap = page.locator('.table-wrap').first();
    await expect(wrap).toHaveAttribute('data-table-list', '');
    const box = await wrap.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(box.scroll, `table wider than its box on ${path}`).toBeLessThanOrEqual(box.client + 1);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    const breaks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('th, td')).map((c) => {
        const s = getComputedStyle(c);
        return `${s.wordBreak} ${s.overflowWrap}`;
      }),
    );
    for (const b of breaks) {
      expect(b).not.toContain('break-all');
      expect(b).not.toContain('anywhere');
    }
  }
});

// Words only break at spaces and hyphens, or by hyphenation of long words (see hyphenation.spec.ts).
// A word that fits on a line never breaks without hyphenation; forced break rules are never used.
for (const path of SAMPLE_PAGES) {
  test(`no word is split by force at 320 on ${label(path)}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, path);
    const split = await page.evaluate(() => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
        const s = getComputedStyle(el);
        if (s.wordBreak === 'break-all' || s.overflowWrap === 'anywhere') out.push(`forced rule on ${el.tagName}`);
      }
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement;
        if (!el || el.closest('script, style, svg, .sr-only, pre')) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        let block: Element | null = el;
        while (block && getComputedStyle(block).display.startsWith('inline')) block = block.parentElement;
        // The line box is the block's content box (list items and cards have padding). When the text is
        // an anonymous item of a flex or grid row (a check mark and its text), its siblings take room too.
        const bs = block ? getComputedStyle(block) : null;
        let width = block ? (block as HTMLElement).clientWidth - parseFloat(bs!.paddingLeft) - parseFloat(bs!.paddingRight) : document.documentElement.clientWidth;
        if (block && block === el && /flex|grid/.test(bs!.display)) {
          const kids = Array.from(block.children);
          width -= kids.reduce((sum, k) => sum + k.getBoundingClientRect().width, 0) + kids.length * (parseFloat(bs!.columnGap) || 0);
        }
        const text = node.textContent || '';
        const re = /[^\s\-–]+/g;
        for (let m = re.exec(text); m; m = re.exec(text)) {
          const range = document.createRange();
          range.setStart(node, m.index);
          range.setEnd(node, m.index + m[0].length);
          const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0);
          if (rects.length < 2 || new Set(rects.map((r) => Math.round(r.top))).size < 2) continue;
          // hyphenate-limit-chars is 12 5 5 because browsers count punctuation: a word of ten
          // letters or fewer must never break; a part of a longer compound may hyphenate.
          const letters = m[0].replace(/[^\p{L}]/gu, '').length;
          const hyphenated = style.hyphens === 'auto' || (style as any).webkitHyphens === 'auto';
          const full = rects.reduce((sum, r) => sum + r.width, 0);
          if (letters <= 10 && full <= width) out.push(`short word split: ${el.tagName.toLowerCase()} "${m[0]}"`);
          else if (!hyphenated && full <= width) out.push(`word split without hyphenation: ${el.tagName.toLowerCase()} "${m[0]}"`);
        }
      }
      return out;
    });
    expect(split).toEqual([]);
  });
}
