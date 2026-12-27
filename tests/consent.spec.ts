// Cookie consent banner: shown to a first-time visitor, bottom, 30 to 45 % of the viewport, inverse
// theme, equal "accept all" and "reject all", settings with categories, the choice kept on the
// device, reopened from the footer. Measurement loads only after consent (tests/measurement.spec.ts).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { UNDECIDED_CONSENT } from '../playwright.config';
import { GTM_ID } from '../src/site.config.mjs';
import { blockVendors, focusIndicatorProblem, open, pageOverflow, tabKeys } from './helpers';

// A visitor who has answered the language question but not the cookie question.
test.use({ storageState: UNDECIDED_CONSENT });
// No test reaches a measurement provider: requests to their hosts are answered locally.
test.beforeEach(async ({ context }) => {
  await blockVendors(context);
});

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const LABELS = {
  de: { path: 'de', accept: 'Alle akzeptieren', reject: 'Alle ablehnen', settings: 'Einstellungen', footer: 'Cookie-Einstellungen' },
  'en-gb': { path: 'en-gb', accept: 'Accept all', reject: 'Reject all', settings: 'Settings', footer: 'Cookie settings' },
  tr: { path: 'tr', accept: 'Tümünü kabul et', reject: 'Tümünü reddet', settings: 'Ayarlar', footer: 'Çerez ayarları' },
} as const;

// On a small screen 45 % would leave the text only a line or two, so there the banner may grow until the
// text part shows 8rem (or all of its text). The 45 % limit is checked wherever it leaves that much.
// tests/consent-small.spec.ts covers the small screens in detail.
const limitProblem = (page: Page) =>
  page.locator('#consent-banner').evaluate((box) => {
    const body = box.querySelector<HTMLElement>('.consent-body')!;
    const height = box.getBoundingClientRect().height;
    const chrome = box.querySelector<HTMLElement>('.consent-inner')!.offsetHeight - body.offsetHeight;
    const text = Math.min(body.scrollHeight, 8 * parseFloat(getComputedStyle(document.documentElement).fontSize));
    if (height > innerHeight + 0.5) return `taller than the screen: ${height}`;
    if (0.45 * innerHeight - chrome >= text) return height / innerHeight <= 0.455 ? '' : `above 45 %: ${height}`;
    return body.clientHeight >= text - 1 ? '' : `text part too low: ${body.clientHeight}`;
  });

for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1366, 900]] as const) {
  test(`at ${width} x ${height} the banner is a labelled bottom region covering 30 to 45 % of the viewport, more only for the text`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'de');
    const banner = page.getByRole('region', { name: 'Ihre Daten, Ihre Entscheidung' });
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute('data-shown', '');
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
    const box = (await banner.boundingBox())!;
    expect(box.height / height).toBeGreaterThanOrEqual(0.3 - 0.005);
    expect(await limitProblem(page)).toBe('');
    expect(Math.round(box.y + box.height)).toBe(height);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    // Not a modal: no dialog role, no inert page.
    expect(await page.locator('[aria-modal="true"]').count()).toBe(0);
  });
}

test('accept and reject have equal weight in every language; settings and the policy link are there', async ({ page }) => {
  for (const l of Object.values(LABELS)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, l.path);
    const accept = page.getByRole('button', { name: l.accept });
    const reject = page.getByRole('button', { name: l.reject });
    await expect(accept).toBeVisible();
    await expect(reject).toBeVisible();
    const look = (el: Element) => {
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.color, s.fontSize, s.fontWeight, s.paddingTop, s.borderRadius].join('|');
    };
    expect(await accept.evaluate(look)).toBe(await reject.evaluate(look));
    const a = (await accept.boundingBox())!;
    const r = (await reject.boundingBox())!;
    expect(Math.abs(a.height - r.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.width - r.width)).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: l.settings, exact: true })).toBeVisible();
    await expect(page.locator('#consent-banner a[href*="cookie"], #consent-banner a[href*="cerez"]')).toHaveCount(1);
  }
});

test('inverse theme: a dark banner in the light theme and a light banner in the dark theme', async ({ page }) => {
  const lum = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, 'en-gb');
    const banner = await page.locator('#consent-banner').evaluate((el) => getComputedStyle(el).backgroundColor);
    const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    if (scheme === 'light') expect(lum(banner)).toBeLessThan(lum(body));
    else expect(lum(banner)).toBeGreaterThan(lum(body));
    const result = await new AxeBuilder({ page }).include('#consent-banner').withTags(TAGS).analyze();
    expect(result.violations.map((v) => v.id), scheme).toEqual([]);
  }
});

test('reject all is stored, exposed and remembered; the footer link reopens the banner and returns focus', async ({ page, context, browserName }) => {
  const keys = tabKeys(browserName);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await open(page, 'en-gb');
  await page.evaluate(() => {
    (window as any).events = [];
    document.addEventListener('consentchange', (e: any) => (window as any).events.push(e.detail));
  });
  expect(await page.evaluate(() => (window as any).consent.state)).toBeNull();
  await page.getByRole('button', { name: 'Reject all' }).click();
  await expect(page.locator('#consent-banner')).toBeHidden();
  const stored = JSON.parse((await page.evaluate(() => localStorage.getItem('corecore-consent')))!);
  expect(stored).toMatchObject({ v: 1, necessary: true, analytics: false, marketing: false });
  expect(await page.evaluate(() => (window as any).consent.state)).toMatchObject({ analytics: false, marketing: false });
  expect(await page.evaluate(() => (window as any).events.length)).toBe(1);

  await open(page, 'en-gb/products');
  await expect(page.locator('#consent-banner')).toBeHidden();

  // Reopen from the footer by keyboard; focus moves into the banner and comes back afterwards.
  const link = page.getByRole('link', { name: 'Cookie settings' });
  await link.focus();
  await page.keyboard.press(keys.prev);
  await page.keyboard.press(keys.next);
  await expect(link).toBeFocused();
  expect(await focusIndicatorProblem(page)).toBe('');
  await page.keyboard.press('Enter');
  await expect(page.locator('#consent-banner')).toBeVisible();
  await expect(page.locator('#consent-banner-title')).toBeFocused();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toHaveAttribute('aria-expanded', 'true');
  const necessary = page.locator('#consent-banner input[data-category="necessary"]');
  await expect(necessary).toBeChecked();
  await expect(necessary).toBeDisabled();
  await page.locator('#consent-banner input[data-category="analytics"]').check();
  await page.getByRole('button', { name: 'Save my choice' }).click();
  await expect(page.locator('#consent-banner')).toBeHidden();
  await expect(link).toBeFocused();
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('corecore-consent')))!)).toMatchObject({ analytics: true, marketing: false });

  // Before consent nothing left the site. Analytics consent loads the tag manager once, nothing else.
  expect(await context.cookies()).toEqual([]);
  await expect.poll(() => requests.filter((u) => !u.startsWith('http://127.0.0.1'))).toEqual([`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`]);
});

test('accept all can be withdrawn through window.consent', async ({ page }) => {
  await open(page, 'tr');
  await page.getByRole('button', { name: 'Tümünü kabul et' }).click();
  expect(await page.evaluate(() => (window as any).consent.state)).toMatchObject({ analytics: true, marketing: true });
  await page.evaluate(() => (window as any).consent.withdraw());
  await expect(page.locator('#consent-banner')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('corecore-consent'))).toBeNull();
});

test('at 200 % text the banner stays within the screen and scrolls as one piece', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'de');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const banner = page.locator('#consent-banner');
  const box = (await banner.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(568.5);
  // Buttons and a readable text height do not fit this screen together (45 % left the text no room at
  // all), so the whole banner scrolls and the text part has no scroll area of its own.
  const scrolls = (el: Element) => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY === 'auto';
  await expect.poll(() => banner.evaluate(scrolls)).toBe(true);
  expect(await page.locator('.consent-body').evaluate(scrolls)).toBe(false);
  await page.getByRole('button', { name: 'Alle ablehnen' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Alle ablehnen' }).click();
  await expect(banner).toBeHidden();
});

test('reduced motion: the slide-in takes no longer than 1 ms', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'de');
  const duration = await page.locator('#consent-banner').evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(duration.split(',').every((d) => parseFloat(d) <= 0.001)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const easing = await page.locator('#consent-banner').evaluate((el) => getComputedStyle(el).transitionTimingFunction);
  expect(easing).toBe('cubic-bezier(0.65, 0, 0.35, 1)');
});

// Blocked storage cannot remember a closed language window, so this visitor's browser speaks the page's
// language and the window does not ask.
test.describe('blocked storage', () => {
  test.use({ locale: 'de-DE' });

  test('the page works when storage throws, and without JavaScript the banner stays hidden', async ({ page, browser }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
    });
    await open(page, 'de');
    await page.getByRole('button', { name: 'Alle ablehnen' }).click();
    await expect(page.locator('#consent-banner')).toBeHidden();

    const context = await browser.newContext({ javaScriptEnabled: false });
    const nojs = await context.newPage();
    await open(nojs, 'de');
    await expect(nojs.locator('#consent-banner')).toBeHidden();
    await expect(nojs.getByRole('link', { name: 'Cookie-Einstellungen' })).toHaveAttribute('href', '/de/rechtliches/cookies');
    await context.close();
  });
});

// Phones (CEREZ-BANDI-MOBIL.md): the browser bars take part of the screen, so the visible height is what
// counts. Every banner button stays fully inside it and can be pressed, with and without the settings.
const fullyClickable = (page: import('@playwright/test').Page) =>
  page.locator('#consent-banner button:visible').evaluateAll((buttons) =>
    buttons.map((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { name: b.textContent!.trim(), inside: r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.left >= 0 && r.right <= innerWidth + 0.5, hit: !!hit && b.contains(hit) };
    }),
  );

for (const [width, height] of [[390, 664], [320, 568]] as const) {
  test(`at ${width} x ${height} (phone minus browser bars) every banner button is inside the view and can be pressed`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'tr');
    const banner = page.locator('#consent-banner');
    await expect(banner).toHaveAttribute('data-shown', '');
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
    const box = (await banner.boundingBox())!;
    expect(box.height / height).toBeGreaterThanOrEqual(0.3 - 0.005);
    expect(await limitProblem(page)).toBe('');
    for (const b of await fullyClickable(page)) expect(b, b.name).toEqual({ name: b.name, inside: true, hit: true });
    await page.locator('[data-consent-more]').click();
    for (const b of await fullyClickable(page)) expect(b, `${b.name} with settings open`).toEqual({ name: b.name, inside: true, hit: true });
    expect(await limitProblem(page), 'settings open').toBe('');
  });
}

test('@touch iPhone: every banner button is inside the view and can be pressed', async ({ page }) => {
  await open(page, 'tr');
  // The slide-in starts two frames after load; wait for it to start before waiting for it to end.
  await expect(page.locator('#consent-banner')).toHaveAttribute('data-shown', '');
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
  for (const b of await fullyClickable(page)) expect(b, b.name).toEqual({ name: b.name, inside: true, hit: true });
  await page.locator('[data-consent-more]').tap();
  for (const b of await fullyClickable(page)) expect(b, `${b.name} with settings open`).toEqual({ name: b.name, inside: true, hit: true });
});

// Findability (bulunabilirlik package): the banner comes after the main content in the HTML, so
// crawlers and screen readers meet the page first. A second skip link leads keyboard users to it.
test('the banner comes after the main content; while it is shown a skip link leads to it', async ({ page, browserName }) => {
  const keys = tabKeys(browserName);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'de');
  const order = await page.evaluate(() => {
    const main = document.querySelector('main')!;
    const banner = document.querySelector('[data-consent]')!;
    return main.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();
  await expect(page.getByRole('region', { name: 'Ihre Daten, Ihre Entscheidung' })).toBeVisible();
  const skip = page.locator('[data-consent-skip]');
  await expect(skip).toHaveText('Zu den Cookie-Einstellungen');
  // The second skip link follows the skip-to-content link in the tab order.
  await page.keyboard.press(keys.next);
  await page.keyboard.press(keys.next);
  await expect(skip).toBeFocused();
  expect(await focusIndicatorProblem(page)).toBe('');
  await page.keyboard.press('Enter');
  await expect(page.locator('#consent-banner-title')).toBeFocused();
  await page.getByRole('button', { name: 'Alle ablehnen' }).click();
  await expect(skip).toBeHidden();
});

test('without a stored choice the HTML still names the banner and hides the skip link until a script shows it', async ({ request }) => {
  const html = await (await request.get('de')).text();
  expect(html.indexOf('data-consent ')).toBeGreaterThan(html.indexOf('</main>'));
  expect(html).toMatch(/<a class="skip-link-consent" href="#consent-banner-title" data-consent-skip hidden>/);
});

// Approved finding 12 (27 December 2026): the pressed button disappears with the banner, so the focus
// moves to the main content, without scrolling. The next Tab then reaches a visible link of the page.
for (const [width, height] of [[320, 640], [640, 320], [1280, 800]] as const) {
  test(`after a choice at ${width} x ${height} the first Tab selects something visible and the page does not jump`, async ({ page, browserName }) => {
    const keys = tabKeys(browserName);
    await page.setViewportSize({ width, height });
    for (const [choice, scroll] of [['[data-consent-none]', 0], ['[data-consent-all]', 300]] as const) {
      await page.goto('about:blank');
      await open(page, 'de');
      await page.evaluate(() => localStorage.removeItem('corecore-consent'));
      await open(page, 'de');
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), scroll);
      await page.locator(choice).click();
      await expect(page.locator('#consent-banner')).toBeHidden();
      await expect(page.locator('main')).toBeFocused();
      expect(await page.evaluate(() => Math.round(scrollY))).toBe(scroll);
      await page.keyboard.press(keys.next);
      const target = page.locator(':focus');
      await expect(target).toHaveCount(1);
      await expect(target).toBeInViewport({ ratio: 0.9 });
      expect(await page.evaluate(() => document.querySelector('main')!.contains(document.activeElement))).toBe(true);
      expect(await focusIndicatorProblem(page)).toBe('');
    }
  });
}
