// HAREKET.md section 8: one shared scrim (2 px blur, black at 0.2) behind every overlay: header
// dropdowns, the mobile menu, the form dropdown and the consent settings. The overlay and the control
// that opened it stay sharp above it; a press on the scrim or Escape closes the overlay.
import { expect, test, type Page } from '@playwright/test';
import { UNDECIDED_CONSENT } from '../playwright.config';
import { open } from './helpers';
import { FORM_ON, NEEDS_FORM } from './form-state';

const scrim = (page: Page) => page.locator('[data-scrim]');

async function scrimState(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
  return scrim(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      opacity: s.opacity,
      visibility: s.visibility,
      blur: s.backdropFilter || (s as any).webkitBackdropFilter,
      color: s.backgroundColor,
      position: s.position,
    };
  });
}

/** Is the element at the centre of this locator's box the element itself (or inside it), not the scrim? */
async function sharp(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (el === hit || el.contains(hit));
  });
}

test('scrim tokens: fixed layer, 2 px blur, black at 0.2, hidden while nothing is open', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  const s = await scrimState(page);
  expect(s.position).toBe('fixed');
  expect(s.blur).toBe('blur(2px)');
  expect(s.color).toBe('rgba(0, 0, 0, 0.2)');
  expect(s.opacity).toBe('0');
  expect(s.visibility).toBe('hidden');
});

test('header dropdown: scrim shows, the header stays sharp, a press on the scrim closes it', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  const button = page.locator('.site-header .nav-group-btn').first();
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  expect((await scrimState(page)).opacity).toBe('1');
  expect(await sharp(page, '.site-header .brand')).toBe(true);
  expect(await sharp(page, `#${await button.getAttribute('aria-controls')} a`)).toBe(true);
  expect(await sharp(page, 'main h1')).toBe(false);
  await page.mouse.click(683, 700);
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  expect((await scrimState(page)).opacity).toBe('0');
  // No scrollbar and no layout shift from the scrim.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('header dropdown: Escape closes it, hides the scrim and returns the focus', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  const button = page.locator('.site-header .nav-group-btn').first();
  await button.focus();
  await page.keyboard.press('Enter');
  expect((await scrimState(page)).opacity).toBe('1');
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  expect((await scrimState(page)).visibility).toBe('hidden');
});

test('mobile menu: scrim behind the open menu, a press on the scrim closes the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'en-gb');
  const toggle = page.locator('.nav-toggle');
  await toggle.click();
  expect((await scrimState(page)).opacity).toBe('1');
  expect(await sharp(page, '.site-nav .nav-list > li > .nav-link')).toBe(true);
  // Press the page below the open menu (the header grows; on phones it is not sticky).
  const bottom = await page.locator('.site-header').evaluate((el) => el.getBoundingClientRect().bottom);
  test.skip(bottom > 834, 'the open menu fills the whole viewport, no scrim area to press');
  await page.mouse.click(195, Math.max(bottom + 5, 834));
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect((await scrimState(page)).opacity).toBe('0');
});

test('form dropdown: scrim behind the list, the field stays sharp, a press on the scrim closes it', { tag: '@form' }, async ({ page }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'en-gb/contact');
  const combo = page.locator('#form-contact-intent-combo');
  await combo.scrollIntoViewIfNeeded();
  await combo.click();
  await expect(combo).toHaveAttribute('aria-expanded', 'true');
  expect((await scrimState(page)).opacity).toBe('1');
  expect(await sharp(page, '#form-contact-intent-combo')).toBe(true);
  expect(await sharp(page, '[role="listbox"]:not([hidden]) [role="option"]')).toBe(true);
  await page.mouse.click(20, 450);
  await expect(combo).toHaveAttribute('aria-expanded', 'false');
  expect((await scrimState(page)).opacity).toBe('0');
});

test.describe('consent settings', () => {
  test.use({ storageState: UNDECIDED_CONSENT });

  test('scrim behind the open settings; Escape folds them and returns the focus', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'en-gb');
    const more = page.locator('[data-consent-more]');
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    expect((await scrimState(page)).opacity).toBe('1');
    expect(await sharp(page, '#consent-banner [data-consent-all]')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(more).toBeFocused();
    expect((await scrimState(page)).opacity).toBe('0');
    await more.click();
    expect((await scrimState(page)).opacity).toBe('1');
    await page.mouse.click(683, 300);
    await expect(more).toHaveAttribute('aria-expanded', 'false');
  });
});

test('reduced motion: the scrim appears and disappears without a fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  const durations = await scrim(page).evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000)));
  for (const d of durations) expect(d).toBeLessThanOrEqual(1);
});
