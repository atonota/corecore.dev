// Phone header (owner's approved finding T2, 27 December 2026): one row with logo and menu button. The
// conversation button sits in the menu and in the first section of the home page.
import { expect, test, type Page } from '@playwright/test';
import { UNDECIDED_CONSENT } from '../playwright.config';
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

test.describe('open menu on a first visit, while the consent banner is shown', () => {
  test.use({ storageState: UNDECIDED_CONSENT });

  const toggle = (page: Page) => page.locator('.nav-toggle');
  const banner = (page: Page) => page.locator('[data-consent]');

  async function firstVisit(page: Page, size: { width: number; height: number }, zoom = 100) {
    await page.setViewportSize(size);
    await open(page, pagePath('home', 'tr-TR'));
    await page.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, zoom);
    await expect(page.locator('[data-consent][data-shown]')).toBeVisible();
    await settled(page);
  }

  /** The banner has finished sliding in. */
  const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));

  /** Menu controls that something covers or that lie outside the screen, after scrolling only the menu itself. */
  const unreachable = (page: Page) => page.evaluate(() => {
    const area = document.querySelector<HTMLElement>('.header-main')!;
    const controls = [...area.querySelectorAll<HTMLElement>('.site-nav :is(a, button), .nav-toggle')].filter((el) => el.getClientRects().length);
    return controls.filter((el) => {
      const now = el.getBoundingClientRect();
      if (now.bottom > innerHeight) area.scrollTop += now.bottom - innerHeight;
      if (now.top < 0) area.scrollTop += now.top;
      const r = el.getBoundingClientRect();
      return [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2].some((y) => !el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
    }).map((el) => el.textContent!.trim());
  });

  /** Is the focused element inside the screen, and is nothing on top of it? */
  const focusShows = (page: Page) => page.evaluate(() => {
    const el = document.activeElement!;
    const r = el.getClientRects()[0];
    return !!r && r.top >= -1 && r.bottom <= innerHeight + 1 && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });

  for (const [width, height, zoom] of [[320, 640, 100], [360, 640, 100], [375, 667, 100], [390, 844, 100], [640, 320, 100], [320, 640, 200], [640, 320, 200], [1100, 700, 200]]) {
    test(`the banner covers no menu control at ${width} x ${height}, ${zoom} % text, and is back after closing`, async ({ page }) => {
      await firstVisit(page, { width, height }, zoom);
      await page.evaluate(() => window.scrollTo({ top: 12, behavior: 'instant' }));
      // With very large text the banner may fill a phone screen, the menu button included: the keyboard opens the menu.
      await toggle(page).focus();
      await page.keyboard.press('Enter');
      await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
      expect(await unreachable(page)).toEqual([]);
      await page.locator('.nav-main .nav-group-btn').last().click();
      expect(await unreachable(page), 'with a submenu open').toEqual([]);
      await page.locator('.lang-btn').click();
      expect(await unreachable(page), 'with the languages open').toEqual([]);
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
      expect(await page.locator('.header-main').evaluate((el) => el.scrollWidth - el.clientWidth), 'no sideways scrolling').toBeLessThanOrEqual(0);
      await toggle(page).click();
      await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle(page)).toBeInViewport();
      await banner(page).locator('[data-consent-none]').click();
      await expect(banner(page)).toBeHidden();
    });
  }

  for (const [width, height] of [[320, 640], [640, 320]]) {
    test(`Tab through the open menu at ${width} x ${height}: the focus always shows, leaving the menu closes it`, async ({ page, browserName }) => {
      const keys = tabKeys(browserName);
      await firstVisit(page, { width, height });
      await toggle(page).focus();
      await page.keyboard.press('Enter');
      const inHeader = () => page.evaluate(() => !!document.activeElement!.closest('.site-header'));
      for (let i = 0; i < 30 && (await inHeader()); i += 1) {
        await expect.poll(() => focusShows(page), { message: `stop ${i}` }).toBe(true);
        expect(await page.evaluate(() => scrollY), 'the page stays still behind the menu').toBe(0);
        await page.keyboard.press(keys.next);
      }
      expect(await inHeader()).toBe(false);
      await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
      await expect.poll(() => focusShows(page), { message: 'first stop after the menu' }).toBe(true);
    });
  }

  test('closing the menu leaves the page where it was while the menu button is in view', async ({ page }) => {
    await firstVisit(page, { width: 1100, height: 700 }, 200);
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
    // A press in the page itself: the click of the test tool may scroll the page first.
    const press = () => toggle(page).evaluate((el: HTMLElement) => el.click());
    await press();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
    await press();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(1500);
  });

  test('focus or a press on the banner closes the menu, so the banner is whole again', async ({ page }) => {
    await firstVisit(page, { width: 390, height: 844 });
    await toggle(page).click();
    await page.locator('#consent-banner-title').focus();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    expect(await focusShows(page)).toBe(true);
    await toggle(page).click();
    // The banner's last row shows below the menu on a tall phone.
    await page.locator('[data-consent-more]').click();
    await expect(page.locator('[data-consent-more]')).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  });

  test('Escape closes the menu before the consent settings and returns the focus to the menu button', async ({ page }) => {
    await firstVisit(page, { width: 320, height: 640 });
    const more = page.locator('[data-consent-more]');
    await more.click();
    await toggle(page).click();
    await page.keyboard.press('Escape');
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle(page)).toBeFocused();
    expect(await focusShows(page)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(more).toBeFocused();
  });
});

test('without the consent banner, closing the menu does not scroll the page back to its button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, pagePath('home', 'tr-TR'));
  await expect(page.locator('[data-consent]')).toBeHidden();
  const menu = page.locator('.nav-toggle');
  await menu.click();
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
  await menu.evaluate((el: HTMLElement) => el.click());
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(300);
});
