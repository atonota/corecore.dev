// Phone header (owner's approved finding T2, 27 December 2026): one row with logo and menu button. The
// conversation button sits in the menu and in the first section of the home page.
import { expect, test } from '@playwright/test';
import { LOCALES, pagePath } from './form-state';
import { focusIndicatorProblem, open, pageOverflow, tabKeys } from './helpers';

const SIZES = [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 640, height: 320 }, { width: 768, height: 1024 }];

test('the closed header is one row and shows no conversation button', async ({ page }) => {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const locale of LOCALES) {
      await open(page, pagePath('home', locale));
      const header = (await page.locator('.site-header').boundingBox())!;
      expect(header.height, `${size.width} ${locale}`).toBeLessThanOrEqual(64);
      const brand = (await page.locator('.brand').boundingBox())!;
      const toggle = (await page.locator('.nav-toggle').boundingBox())!;
      expect(Math.abs(brand.y + brand.height / 2 - toggle.y - toggle.height / 2)).toBeLessThanOrEqual(2);
      await expect(page.locator('.site-header a.btn:visible')).toHaveCount(0);
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    }
  }
});

test('the open menu starts with the conversation button, for thumb and keyboard', async ({ page, browserName }) => {
  const keys = tabKeys(browserName);
  for (const locale of LOCALES) {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, pagePath('products', locale));
    await page.locator('.nav-toggle').focus();
    await page.keyboard.press('Enter');
    const cta = page.locator('.site-header a.btn:visible');
    await expect(cta).toHaveCount(1);
    expect(await cta.getAttribute('href')).toContain(`/${pagePath('contact', locale)}?intent=sales`);
    const box = (await cta.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(640);
    await page.keyboard.press(keys.next);
    await expect(cta).toBeFocused();
    expect(await focusIndicatorProblem(page)).toBe('');
  }
});

test('wide screens keep one conversation button in the header row', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const locale of LOCALES) {
    await open(page, pagePath('home', locale));
    await expect(page.locator('.site-header a.btn:visible')).toHaveCount(1);
    expect((await page.locator('.site-header a.btn:visible').boundingBox())!.y).toBeLessThan(40);
  }
});

test('the first section of the home page offers the conversation, in the first view at 320 x 640', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of LOCALES) {
    await open(page, pagePath('home', locale));
    const talk = page.locator(`.hero a.btn[href*="/${pagePath('contact', locale)}?intent=sales"]`);
    await expect(talk).toHaveCount(1);
    await expect(talk).toBeVisible();
    const box = (await talk.boundingBox())!;
    expect(box.y + box.height, locale).toBeLessThanOrEqual(640);
  }
});

test('a menu opened after scrolling stays on the screen', async ({ page }) => {
  // Phones: the header scrolls away; a part of it can still be touched. Wide: it is sticky.
  for (const size of [{ width: 320, height: 640 }, { width: 640, height: 320 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(size);
    await open(page, pagePath('home', 'de-DE'));
    await page.evaluate(() => window.scrollTo({ top: 12, behavior: 'instant' }));
    await page.locator('.nav-toggle').click();
    const cta = page.locator('.site-header a.btn:visible');
    await expect(cta).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.nav-main .nav-link:visible, .nav-main .nav-group-btn:visible').first()).toBeInViewport({ ratio: 1 });
  }
});

test('large text on a wide screen: the sticky header with its open menu fits and scrolls inside itself', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  await open(page, pagePath('home', 'de-DE'));
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await expect(page.locator('.nav-toggle')).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
  await page.locator('.nav-toggle').click();
  const header = (await page.locator('.site-header').boundingBox())!;
  expect(header.y).toBeGreaterThanOrEqual(-1);
  expect(header.y + header.height).toBeLessThanOrEqual(701);
  const last = page.locator('.theme-toggle');
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('.nav-toggle')).toHaveAttribute('aria-expanded', 'true');
});

test('language list: the check mark stands on the line of the current language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of LOCALES) {
    for (const plain of [false, true]) {
      await open(page, pagePath('home', locale));
      // Engines without a hyphenation dictionary set this class, which changes the layout of controls.
      await page.evaluate((on) => document.documentElement.classList.toggle('no-hyphenation', on), plain);
      await page.locator('.nav-toggle').click();
      await page.locator('.lang-btn').click();
      const row = await page.evaluate(() => {
        const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
        const text = box('.lang-current [lang]');
        const icon = box('.lang-current .icon');
        return { gap: icon.left - text.right, off: Math.abs((icon.top + icon.bottom) / 2 - (text.top + text.bottom) / 2) };
      });
      expect(row.off, `${locale} no-hyphenation ${plain}: same line`).toBeLessThanOrEqual(2);
      expect(row.gap, `${locale} no-hyphenation ${plain}: after the name`).toBeGreaterThanOrEqual(0);
    }
  }
});

test('menu: the language name starts right after its icon, on the same line as the theme label', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of LOCALES) {
    await open(page, pagePath('home', locale));
    await page.locator('.nav-toggle').click();
    const x = await page.evaluate(() => {
      const left = (sel: string) => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(sel)!);
        return range.getBoundingClientRect().left;
      };
      const icon = document.querySelector('.lang-btn .icon')!.getBoundingClientRect();
      const chevron = document.querySelector('.lang-btn .chevron')!.getBoundingClientRect();
      const other = document.querySelector('.nav-main .nav-group-btn .chevron')!.getBoundingClientRect();
      return { icon: icon.right, language: left('.lang-btn [lang]'), theme: left('.theme-label'), chevron: chevron.right, other: other.right };
    });
    expect(x.language - x.icon, locale).toBeGreaterThan(0);
    expect(x.language - x.icon, locale).toBeLessThanOrEqual(12);
    expect(Math.abs(x.language - x.theme), locale).toBeLessThanOrEqual(1);
    expect(Math.abs(x.chevron - x.other), locale).toBeLessThanOrEqual(1);
  }
});
