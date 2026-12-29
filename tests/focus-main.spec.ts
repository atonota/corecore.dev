// The keyboard focus stays visible after the cookie choice and after the link to the content, wherever the page stands:
// one straight bar under the header, no ring (approved finding, 28 December 2026). Measured in real screenshots,
// because a style on the element says nothing about what covers it.
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { UNDECIDED_CONSENT } from '../playwright.config';
import { blockVendors, open, tabKeys } from './helpers';

test.use({ storageState: UNDECIDED_CONSENT });
// Chromium on Linux may draw letters with coloured edges and drops them while the bar is there. The letters of the header
// would then count as part of the focus, although nothing moves. So the letters keep plain grey edges here.
test.use({ launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? { args: ['--disable-lcd-text'] } : {}) });

const VIEWS = [[320, 640], [640, 320], [768, 1024], [1280, 800]] as const;
const BANNER = '#consent-banner';
const LINK = 'footer [data-consent-open-link]';
const reject = (page: Page) => page.locator('[data-consent-none]');
const pixels = async (page: Page) => sharp(await page.screenshot({ animations: 'disabled', scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** What the focus draws on the screen: the rows that change when it leaves. Rows are counted from the header's edge. */
async function mark(page: Page) {
  const line = await page.evaluate(() => Math.max(0, Math.round(document.querySelector('.site-header')!.getBoundingClientRect().bottom)));
  const a = await pixels(page);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.waitForTimeout(150);
  const b = await pixels(page);
  const { width, height } = a.info;
  const at = (img: typeof a, x: number, y: number) => [0, 1, 2].map((i) => img.data[(y * width + x) * 3 + i]);
  const far = (p: number[], q: number[], limit: number) => p.reduce((n, v, i) => n + Math.abs(v - q[i]), 0) > limit;
  const rows: number[] = [];
  let changed = 0;
  let full = 0; // changed from edge to edge
  let solid = 0; // and one colour from edge to edge
  for (let y = 0; y < height; y++) {
    let hits = 0;
    let same = true;
    for (let x = 0; x < width; x++) {
      if (far(at(a, x, y), at(b, x, y), 60)) hits++;
      if (far(at(a, x, y), at(a, 0, y), 18)) same = false;
    }
    changed += hits;
    if (hits) rows.push(y - line);
    if (hits >= width * 0.97) full++;
    if (hits && same) solid++;
  }
  return { changed, rows, full, solid };
}

async function arrive(page: Page, path: string, [width, height]: readonly [number, number]) {
  await blockVendors(page.context());
  await page.setViewportSize({ width, height });
  await page.goto('about:blank');
  await open(page, path);
  await page.evaluate(() => localStorage.removeItem('corecore-consent'));
  await open(page, path);
  await expect(page.locator(BANNER)).toHaveAttribute('data-shown', '');
}
const scrollTo = (page: Page, top: number) => page.evaluate((y) => { window.scrollTo({ top: y, behavior: 'instant' }); return scrollY; }, top);
/** The place of the content on the page: the bar must not move it. */
const layout = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main > *, main h1, main h2, footer')].map((el) => Math.round((el.getBoundingClientRect().top + scrollY) * 10) / 10));

for (const view of VIEWS) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${view.join(' x ')}, ${colorScheme}: a choice by keyboard shows one bar under the header, by pointer none`, async ({ page, browserName }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      for (const path of ['tr', 'tr/yasal/gizlilik']) {
        for (const y of [0, 700, 3000]) {
          for (const by of ['keyboard', 'pointer']) {
            const where = `${path} ${y} ${by}`;
            await arrive(page, path, view);
            await page.keyboard.press(tabKeys(browserName).next);
            if (by === 'keyboard') await reject(page).focus();
            await scrollTo(page, y);
            await page.waitForTimeout(200);
            const start = await scrollTo(page, y);
            const before = await layout(page);
            if (by === 'keyboard') await page.keyboard.press('Enter');
            else await reject(page).click();
            await expect(page.locator(BANNER)).toBeHidden();
            await expect(page.locator('main'), where).toBeFocused();
            expect(Math.abs((await page.evaluate(() => scrollY)) - start), `${where}: the page stays`).toBeLessThanOrEqual(1);
            expect(await layout(page), `${where}: the content stays`).toEqual(before);
            await page.mouse.move(0, 0);
            await page.waitForTimeout(300);
            const m = await mark(page);
            if (by === 'pointer') {
              expect(m.changed, where).toBe(0);
              continue;
            }
            // The bar has 3 px and a line of 3 px in the ground colour below it. Nothing else changes: no ring.
            expect(m.full, `${where}: rows of the bar`).toBeGreaterThanOrEqual(3);
            expect(m.rows[0], `${where}: right under the header`).toBeGreaterThanOrEqual(0);
            expect(m.rows.at(-1), `${where}: no ring`).toBeLessThan(6);
            expect(m.rows.length, `${where}: no ring`).toBeLessThanOrEqual(6);
          }
        }
      }
    });
  }

  test(`${view.join(' x ')}: the link to the content shows the bar, also after scrolling`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const y of [0, 900]) {
      await arrive(page, 'tr', view);
      await reject(page).click();
      await expect(page.locator(BANNER)).toBeHidden();
      await page.keyboard.press('Tab');
      await page.locator('.skip-link').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('main')).toBeFocused();
      if (y) await scrollTo(page, y);
      await page.waitForTimeout(300);
      expect((await mark(page)).full, String(y)).toBeGreaterThanOrEqual(3);
    }
  });

  // At the end of the page the main content is out of view, so its bar could not be seen there.
  test(`${view.join(' x ')}: at the end of the page a choice by keyboard keeps a visible focus on the screen`, async ({ page, browserName }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      for (const path of ['tr', 'tr/yasal/gizlilik']) {
        await arrive(page, path, view);
        await page.keyboard.press(tabKeys(browserName).next);
        await reject(page).focus();
        await scrollTo(page, 1e6);
        await page.keyboard.press('Enter');
        await expect(page.locator(BANNER)).toBeHidden();
        await page.waitForTimeout(400);
        const inMain = await page.locator('main').evaluate((el) => el === document.activeElement);
        if (!inMain) {
          await expect(page.locator(LINK)).toBeFocused();
          await expect(page.locator(LINK)).toBeInViewport({ ratio: 1 });
        }
        expect((await mark(page)).changed, `${path} ${colorScheme}: pixels of the mark`).toBeGreaterThan(100);
      }
    }
  });
}

test('the bar replaces the reading progress line, scrolls with nothing and lies under an open dropdown', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await arrive(page, 'tr/yasal/gizlilik', [1280, 800]);
  await page.keyboard.press(tabKeys(browserName).next);
  await reject(page).focus();
  await scrollTo(page, 1500);
  await page.keyboard.press('Enter');
  await expect(page.locator(BANNER)).toBeHidden();
  await page.waitForTimeout(700);
  expect((await mark(page)).full).toBeGreaterThanOrEqual(3);
  // Header, menus, banner and windows have a higher layer than the bar.
  const layers = await page.evaluate(() => {
    const main = document.querySelector<HTMLElement>('main')!;
    document.documentElement.setAttribute('data-kbd', '');
    main.focus({ preventScroll: true });
    return { bar: Number(getComputedStyle(main, '::before').zIndex), others: ['.site-header', '#consent-banner'].map((s) => Number(getComputedStyle(document.querySelector(s)!).zIndex)) };
  });
  for (const z of layers.others) expect(z).toBeGreaterThan(layers.bar);
});

test('on paper there is no bar', async ({ page, browserName }) => {
  await arrive(page, 'tr', [1280, 800]);
  await page.keyboard.press(tabKeys(browserName).next);
  await reject(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.emulateMedia({ media: 'print' });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('main')!, '::before').content)).toMatch(/^(none|normal)$/);
});

// High contrast (forced colours): the system replaces the bar's colour and shadow. Chromium only: WebKit has no such mode.
for (const view of VIEWS) {
  test(`forced colours, ${view.join(' x ')}: a choice by keyboard shows a line across the screen`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'forced colours exist in Chromium only');
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    for (const y of [0, 700, 3000]) {
      await arrive(page, 'tr', view);
      await page.keyboard.press('Tab');
      await reject(page).focus();
      await scrollTo(page, y);
      await page.keyboard.press('Enter');
      await expect(page.locator(BANNER)).toBeHidden();
      await expect(page.locator('main')).toBeFocused();
      await page.waitForTimeout(300);
      const styles = await page.evaluate(() => [getComputedStyle(document.querySelector('main')!).outlineStyle, getComputedStyle(document.querySelector('main')!, '::before').outline]);
      expect(styles[0]).toBe('none');
      expect(styles[1]).toMatch(/solid.* 2px|2px solid/);
      expect((await mark(page)).solid, `${y}: rows of the line`).toBeGreaterThanOrEqual(2);
    }
  });
}
