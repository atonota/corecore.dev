// Home page length on a phone (approved finding 8, 27 December 2026). Before: about 40 screens at
// 320 x 640. The details live on their own pages; the home page leads there.
import { expect, test } from '@playwright/test';
import { LOCALES, pagePath } from './form-state';
import { RECORDS } from './site';
import { open, pageOverflow } from './helpers';

const SCREENS = 20;

test('the home page stays under 20 screens at 320 x 640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of LOCALES) {
    await open(page, pagePath('home', locale));
    const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
    expect(screens, locale).toBeLessThanOrEqual(SCREENS);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
  }
});

// A phone held sideways is wide but low, so the width alone does not tell that the outline is needed.
for (const [width, height, screens] of [[640, 320, 30], [844, 390, 24]]) {
  test(`the home page stays under ${screens} screens at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const locale of LOCALES) {
      await open(page, pagePath('home', locale));
      expect(await page.evaluate(() => document.documentElement.scrollHeight / innerHeight), locale).toBeLessThanOrEqual(screens);
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    }
  });
}

test('phone held sideways: the text of each solution covers its whole tile', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  for (const locale of LOCALES) {
    await open(page, pagePath('home', locale));
    const gaps = await page.locator('.section-brief .tile').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height - el.querySelector('.tile-copy')!.getBoundingClientRect().height)));
    expect(gaps, locale).toHaveLength(3);
    expect(Math.max(...gaps), locale).toBeLessThanOrEqual(1);
  }
});

test('a phone shows no photo behind the text of a solution and does not download it', async ({ page }) => {
  const photos: string[] = [];
  page.on('request', (r) => r.resourceType() === 'image' && photos.push(r.url()));
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, pagePath('home', 'tr-TR'));
  const media = page.locator('.section-brief .tile-media');
  await expect(media).toHaveCount(3);
  const names = await media.locator('img').evaluateAll((els) => els.map((el) => (el as HTMLImageElement).src));
  await page.locator('.section-brief .tile').last().scrollIntoViewIfNeeded();
  for (let i = 0; i < 3; i++) await expect(media.nth(i)).toBeHidden();
  expect(await media.locator('img').evaluateAll((els) => els.filter((el) => (el as HTMLImageElement).currentSrc && (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0).length)).toBe(0);
  expect(photos.filter((u) => names.includes(u))).toEqual([]);
});

for (const font of ['Outfit', 'the fallback font']) {
  test(`the eight standards stand in full rows of equal boxes, with ${font}`, async ({ page }) => {
    // A late web font makes the longest name wrap. Its box must not stand out from the row then.
    if (font !== 'Outfit') await page.route(/\.woff2/, (route) => route.abort());
    for (const [width, columns] of [[320, 2], [390, 2], [639, 2], [640, 4], [641, 4], [768, 4], [844, 4], [1024, 4], [1100, 4], [1199, 4], [1200, 8], [1201, 8], [1280, 8], [1920, 8]]) {
      await page.setViewportSize({ width, height: 800 });
      await open(page, pagePath('home', 'de-DE'));
      const boxes = await page.locator('.logo-word').evaluateAll((els) => els.map((el) => {
        const { top, height } = el.getBoundingClientRect();
        return { top: Math.round(top), height: Math.round(height) };
      }));
      expect(boxes).toHaveLength(8);
      for (let i = 0; i < 8; i += columns) {
        const row = boxes.slice(i, i + columns);
        expect(row, `${width}, row from ${i}`).toEqual(row.map(() => row[0]));
      }
      expect(new Set(boxes.map((b) => b.top)).size, `${width}: rows`).toBe(8 / columns);
    }
  });
}

for (const id of ['home', 'customers']) {
  test(`${id}: no standard name breaks inside a word when the visitor enlarges the text`, async ({ page }) => {
    for (const locale of LOCALES) {
      await open(page, pagePath(id, locale));
      for (const width of [320, 390, 768, 1200, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        for (const size of [100, 115, 130, 200]) {
          await page.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, size);
          const result = await page.locator('.logo-word').evaluateAll((els) => els.map((el) => {
            const text = el.firstChild as Text;
            const lines = (from: number, to: number) => {
              const range = document.createRange();
              range.setStart(text, from);
              range.setEnd(text, to);
              return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
            };
            return {
              broken: [...text.data.matchAll(/\S+/g)].filter((m) => lines(m.index, m.index + m[0].length) > 1).map((m) => m[0]),
              lines: lines(0, text.length),
            };
          }));
          expect(result, `${locale} ${width} ${size}%`).toHaveLength(8);
          expect(result.flatMap((r) => r.broken), `${locale} ${width} ${size}%`).toEqual([]);
          if (size === 100) expect(result.map((r) => r.lines), `${locale} ${width}: one line per name`).toEqual(Array(8).fill(1));
          expect(await pageOverflow(page), `${locale} ${width} ${size}%`).toBeLessThanOrEqual(0);
        }
      }
    }
  });
}

test('what left the home page stands on the page that covers it, and the home page leads there', async ({ page }) => {
  // Section id on its new page, then the page the home page links to.
  const moved = [
    ['solutions', ['audience']],
    ['platform', ['how', 'principles', 'figures']],
    ['architecture', ['layers']],
  ] as const;
  const home = RECORDS.pages.find((p) => p.id === 'home').sections.map((s: any) => s.id);
  for (const locale of LOCALES) {
    await open(page, pagePath('home', locale));
    for (const id of [...moved.map(([p]) => p), 'products', 'customers', 'news', 'trust', 'resources']) {
      await expect(page.locator(`main a[href="/${pagePath(id, locale)}"]`).first(), `${locale} ${id}`).toBeVisible();
    }
    for (const [id, sections] of moved) {
      await open(page, pagePath(id, locale));
      for (const section of sections) {
        expect(home).not.toContain(section);
        await expect(page.locator(`main section#${section}`), `${locale} ${id}#${section}`).toBeVisible();
      }
    }
  }
});
