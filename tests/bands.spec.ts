// HAREKET.md 6 and 6a: full-width photo bands on landing, listing and detail pages. While a band is
// near the view its photo is fixed to the viewport and the band clips it (a window onto a still
// picture). Reduced motion keeps the photo inside the band. A photo never shows twice on one page.
import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

const PAGES_WITH_BANDS = [
  'de', 'en-gb', 'tr',
  'de/produkte', 'en-gb/services', 'tr/cozumler', 'en-gb/use-cases', 'de/ressourcen', 'en-gb/news',
  'de/unternehmen', 'en-gb/company/careers', 'tr/sirket/is-ortakligi', 'en-gb/trust-centre', 'de/support', 'en-gb/company/investors',
  'de/produkte/sdk', 'en-gb/solutions/human-resources', 'tr/kullanim-ornekleri/bir-bayi-cok-kiraci', 'en-gb/resources/roadmap',
];

/** File stem of every photo in the main area, for example "head-contact" from /_astro/head-contact.AbC123_Z1x.webp. */
const photoStems = (page: Page) =>
  page.locator('main picture img').evaluateAll((imgs) =>
    imgs.map((img) => (img.getAttribute('src') ?? '').split('/').pop()!.split('.')[0]).filter((s) => !s.startsWith('portrait-')),
  );

for (const path of PAGES_WITH_BANDS) {
  test(`/${path}: at least one photo band, each with a heading, text and one action; no photo twice`, async ({ page }) => {
    await open(page, path);
    const bands = page.locator('main [data-photo-band]');
    expect(await bands.count()).toBeGreaterThan(0);
    for (const band of await bands.all()) {
      await expect(band.locator('h2')).toHaveCount(1);
      await expect(band.locator('.photo-band-text')).toHaveCount(1);
      await expect(band.locator('.photo-band-action a[href]')).toHaveCount(1);
      await expect(band.locator('.photo-band-media img')).toHaveAttribute('alt', '');
    }
    const stems = await photoStems(page);
    const bandStems = await bands.locator('.photo-band-media img').evaluateAll((imgs) => imgs.map((i) => (i.getAttribute('src') ?? '').split('/').pop()!.split('.')[0]));
    for (const stem of bandStems) expect(stems.filter((s) => s === stem), `${stem} on /${path}`).toHaveLength(1);
  });
}

for (const width of [390, 1366]) {
  test(`fixed window at ${width} px: the photo stays still in the viewport and never shows outside the band`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await open(page, 'en-gb/products');
    const band = page.locator('main [data-photo-band]').first();
    await band.scrollIntoViewIfNeeded();
    await expect(band).toHaveAttribute('data-near', '');
    const media = band.locator('.photo-band-media');
    expect(await media.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
    expect(await band.evaluate((el) => getComputedStyle(el).clipPath)).toBe('inset(0px)');
    // Scroll the band to the lower half: the photo's box stays put while the band moves.
    const y0 = await page.evaluate(() => scrollY);
    const before = await media.boundingBox();
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(y0);
    expect(await media.boundingBox()).toEqual(before);
    // Above and below the band, the page shows, not the band photo.
    const box = (await band.boundingBox())!;
    const outside = await page.evaluate(([top, bottom]) => {
      const pts = [top - 4, bottom + 4].filter((y) => y > 0 && y < innerHeight);
      return pts.map((y) => !!document.elementFromPoint(innerWidth / 2, y)?.closest('.photo-band-media'));
    }, [box.y, box.y + box.height]);
    expect(outside.every((hit) => !hit)).toBe(true);
    // The heading and the text are light on the dark layer.
    expect(await band.locator('h2').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 255, 255)');
  });
}

test('far bands keep a normal photo, so their images load lazily', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  const last = page.locator('main [data-photo-band]').last();
  expect(await last.getAttribute('data-near')).toBeNull();
  await expect(last.locator('img')).toHaveAttribute('loading', 'lazy');
  expect(await last.locator('.photo-band-media').evaluate((el) => getComputedStyle(el).position)).toBe('absolute');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the photo simply covers the band: no fixed layer, no clip', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'en-gb/products');
    const band = page.locator('main [data-photo-band]').first();
    await band.scrollIntoViewIfNeeded();
    expect(await band.locator('.photo-band-media').evaluate((el) => getComputedStyle(el).position)).toBe('absolute');
    expect(await band.evaluate((el) => getComputedStyle(el).clipPath)).toBe('none');
  });
});

test('@touch iPhone: the band photo is fixed and stays inside the band', async ({ page }) => {
  await open(page, 'en-gb/products');
  const band = page.locator('main [data-photo-band]').first();
  await band.scrollIntoViewIfNeeded();
  await expect(band).toHaveAttribute('data-near', '');
  expect(await band.locator('.photo-band-media').evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
  const box = (await band.boundingBox())!;
  const outside = await page.evaluate(([top, bottom]) => {
    const pts = [top - 4, bottom + 4].filter((y) => y > 0 && y < innerHeight);
    return pts.map((y) => !!document.elementFromPoint(innerWidth / 2, y)?.closest('.photo-band-media'));
  }, [box.y, box.y + box.height]);
  expect(outside.every((hit) => !hit)).toBe(true);
});
