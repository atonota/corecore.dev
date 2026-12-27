// HAREKET.md 1 to 5: scroll-linked photo parallax, reveal on entering the view, micro-interactions,
// sticky side columns, a sticky table of contents and the reading progress bar.
import { expect, test } from '@playwright/test';
import { open } from './helpers';

const GUIDE = 'tr/kaynaklar/gelistiriciler-icin-baslangic';

test('parallax: card and head photos move inside a fixed mask, scaled so no edge shows', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'en-gb/products');
  const supported = await page.evaluate(() => CSS.supports('animation-timeline: view()'));
  test.skip(!supported, 'no scroll-driven animations in this engine: the photo stays still');
  const photo = page.locator('.page-head-media .photo');
  const style = await photo.evaluate((el) => [getComputedStyle(el).animationName, getComputedStyle(el).scale]);
  expect(style).toEqual(['media-parallax', '1.12']);
  expect(await page.locator('.page-head-media picture').evaluate((el) => getComputedStyle(el).overflow)).toBe('clip');
  const card = page.locator('.card-media .photo, .tile-media .photo, .story-media .photo').first();
  expect(await card.evaluate((el) => getComputedStyle(el).animationName)).toBe('media-parallax');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('photos are still, nothing waits to be revealed, no progress bar', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'en-gb/products');
    expect(await page.locator('.page-head-media .photo').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await page.locator('[data-reveal="wait"]').count()).toBe(0);
    await open(page, GUIDE);
    expect(await page.locator('.reading-progress').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every section and card is visible', async ({ page }) => {
    await open(page, 'de');
    expect(await page.locator('[data-reveal]').count()).toBe(0);
    const hidden = await page.locator('main .section-head, main .grid > *').evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== '1').length);
    expect(hidden).toBe(0);
  });
});

test('reveal: items below the first view wait, then rise into place once they are reached', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  // Nothing in the first view is hidden.
  // Nothing in the view stays hidden (late font loading may move items up into it first).
  await expect
    .poll(() => page.locator('[data-reveal="wait"]').evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().top < innerHeight).length))
    .toBe(0);
  const waiting = page.locator('[data-reveal="wait"]').first();
  await expect(waiting).toHaveCSS('opacity', '0');
  const handle = await waiting.elementHandle();
  await waiting.scrollIntoViewIfNeeded();
  await expect.poll(() => handle!.getAttribute('data-reveal')).toBe('in');
  await expect.poll(() => handle!.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
});

test('cards lift and zoom their photo on hover, and return when the pointer leaves', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'en-gb/products');
  const card = page.locator('main a.card').first();
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
  await card.hover();
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).translate)).toBe('0px -4px');
  await page.mouse.move(5, 5);
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px)$/);
});

test('reading page at 1366 px: the photo and the table of contents stay in view, never over the footer', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, GUIDE);
  const aside = page.locator('.reading-aside');
  await expect(aside.locator('.photo')).toBeVisible();
  await expect(aside.locator('[data-toc] a').first()).toBeVisible();
  expect(await aside.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  // Scroll a little into the article: the side column sticks just below the header.
  const mainTop = await page.locator('.reading-main').evaluate((el) => el.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => scrollTo(0, y), mainTop + 120);
  const headerBottom = await page.locator('.site-header').evaluate((el) => el.getBoundingClientRect().bottom);
  const box = (await aside.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(headerBottom - 1);
  expect(box.y).toBeLessThanOrEqual(headerBottom + 48);
  expect(box.y + box.height).toBeLessThanOrEqual(900);
  // The current section is marked in the table of contents.
  await expect(page.locator('[data-toc] a[aria-current="true"]')).toHaveCount(1);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const end = (await aside.boundingBox())!;
  const footer = (await page.locator('.site-footer').boundingBox())!;
  expect(end.y + end.height).toBeLessThanOrEqual(footer.y);
});

test('reading page at 390 px: the columns stack and nothing sticks', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, GUIDE);
  expect(await page.locator('.reading-aside').evaluate((el) => getComputedStyle(el).position)).toBe('static');
});

test('a link in the table of contents brings its heading below the sticky header, not under it', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'en-gb/legal/privacy');
  const link = page.locator('[data-toc] a').nth(2);
  const target = page.locator((await link.getAttribute('href'))!);
  await link.click();
  await expect.poll(async () => (await target.boundingBox())!.y).toBeGreaterThanOrEqual(
    await page.locator('.site-header').evaluate((el) => el.getBoundingClientRect().bottom - 1),
  );
});

test('the reading progress bar is decorative and grows with the scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, GUIDE);
  const bar = page.locator('.reading-progress');
  await expect(bar).toHaveAttribute('aria-hidden', 'true');
  const supported = await page.evaluate(() => CSS.supports('animation-timeline: scroll()'));
  test.skip(!supported, 'no scroll-driven animations in this engine: no bar');
  const scale = () => bar.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  const start = await scale();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2));
  await expect.poll(scale).toBeGreaterThan(start);
});

// Without a scroll position (before the first frame, or on a page that fits the screen) the browser does not
// apply the animation. The bar's own value then counts, and it must not be a full bar.
test('the reading progress bar is empty while the page has nothing to scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, GUIDE);
  const supported = await page.evaluate(() => CSS.supports('animation-timeline: scroll()'));
  test.skip(!supported, 'no scroll-driven animations in this engine: no bar');
  await page.addStyleTag({ content: 'body > :not(:has(.reading-progress)):not(.reading-progress), main > :not(.reading-progress) { display: none !important; }' });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  const bar = page.locator('.reading-progress');
  await expect(bar).toHaveCSS('display', 'block');
  await expect.poll(() => bar.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)).toBe(0);
});
