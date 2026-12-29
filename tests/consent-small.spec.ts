// Cookie banner on small screens and with large text: the text part keeps a readable height
// (8rem, or all of it when it is shorter), one area scrolls at a time, and every button can be reached.
import { expect, test, type Page } from '@playwright/test';
import { UNDECIDED_CONSENT } from '../playwright.config';
import { focusIndicatorProblem, blockVendors, open as openFresh, pageOverflow, tabKeys } from './helpers';

const BOX = '#consent-banner';
const MORE = '[data-consent-more]';
const ACCEPT = '[data-consent-all]';
const REJECT = '[data-consent-none]';
const OPTION_NAME = '.choice:has([data-category="analytics"]) strong';
const OPTION_CONTROL = '[data-category="analytics"]';
const arrived = (page: Page) => expect(page.locator(BOX)).toHaveAttribute('data-shown', '');

// A visitor who has answered the language question but not the cookie question.
test.use({ storageState: UNDECIDED_CONSENT });
test.beforeEach(async ({ context }) => {
  await blockVendors(context);
});

const SCREENS = [
  [320, 480, 100], [320, 568, 100], [320, 640, 100], [568, 320, 100], [640, 320, 100], [844, 390, 100],
  [320, 480, 200], [320, 640, 200], [390, 844, 200], [568, 320, 200], [640, 320, 200], [1366, 768, 100],
] as const;
const LOCALES = ['de', 'en-gb', 'tr'] as const;

async function start(page: Page, locale: string, width: number, height: number, zoom: number) {
  await page.setViewportSize({ width, height });
  await openFresh(page, locale);
  await arrived(page);
  if (zoom !== 100) await page.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, zoom);
  await rest(page);
}

/** Waits until the slide-in has ended and the banner height no longer changes. */
async function rest(page: Page) {
  await page.evaluate(async (box) => {
    const el = document.querySelector(box)!;
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined)));
    const frame = () => new Promise((done) => requestAnimationFrame(() => done(undefined)));
    for (let same = 0, last = -1, n = 0; same < 3 && n < 60; n++) {
      await frame();
      const now = el.getBoundingClientRect().height;
      same = now === last ? same + 1 : 0;
      last = now;
    }
  }, BOX);
}

/** The part of each element that is really visible inside the window and every clipping ancestor. */
const visible = (page: Page, selectors: string[]) =>
  page.evaluate((list) => list.flatMap((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((e) => e.getClientRects().length).map((e) => {
    const r = e.getBoundingClientRect();
    let top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
      if (getComputedStyle(x).overflowY === 'visible') continue;
      const c = x.getBoundingClientRect();
      top = Math.max(top, c.top);
      bottom = Math.min(bottom, c.bottom);
    }
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { name: (e.textContent || s).trim().slice(0, 40), full: bottom - top >= r.height - 1, hit: !!hit && (e === hit || e.contains(hit)), width: r.width, height: r.height };
  })), selectors);

/** Lines of text inside the scroll area that its top edge cuts in half. */
const cutLines = (page: Page) =>
  page.evaluate((selector) => {
    const box = document.querySelector<HTMLElement>(selector)!;
    const body = box.querySelector<HTMLElement>('.consent-body')!;
    const edge = Math.max(box.getBoundingClientRect().top, box.scrollHeight > box.clientHeight + 1 ? 0 : body.getBoundingClientRect().top);
    // At its start nothing is scrolled away; a tight heading's glyph box may still reach over the edge.
    if (box.scrollTop + body.scrollTop === 0) return [];
    const out: string[] = [];
    const walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(n);
      if ([...range.getClientRects()].some((r) => r.top < edge - 1 && r.bottom > edge + 1)) out.push(n.textContent!.trim());
    }
    return out;
  }, BOX);

async function check(page: Page, what: string, { height, pinned }: { height: number; pinned: boolean }) {
  const m = await page.evaluate((selector) => {
    const box = document.querySelector<HTMLElement>(selector)!;
    const body = box.querySelector<HTMLElement>('.consent-body')!;
    const r = box.getBoundingClientRect();
    const scrollers = [box, ...box.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY));
    const kids = [...body.children].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
    return {
      top: r.top, bottom: r.bottom, height: r.height,
      scrollers: scrollers.map((e) => e.className), whole: scrollers[0] === box,
      body: body.clientHeight, content: Math.max(...kids.map((k) => k.bottom)) - Math.min(...kids.map((k) => k.top)),
      rest: box.querySelector<HTMLElement>('.consent-inner')!.offsetHeight - body.offsetHeight,
      rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
      header: document.querySelector<HTMLElement>('.site-header')!.offsetHeight,
    };
  }, BOX);
  const text = Math.min(m.content, 8 * m.rem);
  expect(m.scrollers.length, `${what}: scroll areas ${m.scrollers.join(' + ')}`).toBeLessThanOrEqual(1);
  expect(m.top, `${what}: top edge, below the header`).toBeGreaterThanOrEqual(m.header - 0.5);
  expect(Math.round(m.bottom), `${what}: bottom edge`).toBe(height);
  expect(await pageOverflow(page), `${what}: page overflow`).toBeLessThanOrEqual(0);
  if (pinned) expect(m.whole, `${what}: the buttons need no scrolling`).toBe(false);
  if (!m.whole) {
    expect(m.body, `${what}: visible text height`).toBeGreaterThanOrEqual(text - 1);
    for (const b of await visible(page, [`${BOX} button`])) expect(b, `${what}: ${b.name}`).toMatchObject({ full: true, hit: true });
    // Where the text already has its room below 45 % of the screen, that limit stays.
    if (0.45 * height - m.rest >= text) expect(m.height / height, `${what}: 45 % limit`).toBeLessThanOrEqual(0.455);
  } else {
    // Only a screen that cannot hold the header, the text height and the buttons together scrolls as a whole.
    expect(m.header + m.rest + text, `${what}: scrolls as a whole only when it must`).toBeGreaterThan(height - 1);
  }
  const buttons = page.locator(`${BOX} button:visible`);
  for (let i = 0; i < await buttons.count(); i++) {
    await buttons.nth(i).evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
    const [b] = (await visible(page, [`${BOX} button`])).slice(i, i + 1);
    expect(b, `${what}: ${b.name} after scrolling`).toMatchObject({ full: true, hit: true });
  }
  // Accept and reject: same size, on the screen together.
  await page.locator(`${BOX} ${ACCEPT}`).evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
  await page.locator(`${BOX} ${REJECT}`).evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
  const [a, r] = await visible(page, [`${BOX} ${ACCEPT}`, `${BOX} ${REJECT}`]);
  expect([a.full, r.full], `${what}: accept and reject together`).toEqual([true, true]);
  expect(Math.abs(a.height - r.height), `${what}: equal height`).toBeLessThanOrEqual(1);
  expect(Math.abs(a.width - r.width), `${what}: equal width`).toBeLessThanOrEqual(1);
  // The start of the text can be reached again.
  await page.locator(`${BOX} h2`).evaluate((h) => h.scrollIntoView({ block: 'nearest' }));
  expect((await visible(page, [`${BOX} h2`]))[0], `${what}: heading`).toMatchObject({ full: true });
}

for (const [width, height, zoom] of SCREENS) {
  test(`banner at ${width} x ${height}, ${zoom} % text: readable text, one scroll area, whole buttons`, async ({ page }) => {
    for (const locale of LOCALES) {
      await start(page, locale, width, height, zoom);
      await check(page, `${locale} first view`, { height, pinned: zoom === 100 });
      const more = page.locator(`${BOX} ${MORE}`);
      await more.focus();
      // WebKit scrolls to the focused button after focus() has returned; a visitor presses Enter later than that.
      await expect.poll(async () => (await visible(page, [`${BOX} ${MORE}`]))[0]?.full).toBe(true);
      await page.keyboard.press('Enter');
      await rest(page);
      await expect(more).toBeFocused();
      const option = await visible(page, [OPTION_NAME, OPTION_CONTROL].map((s) => `${BOX} ${s}`));
      expect(option.map((o) => o.full), `${locale}: name and switch of the first optional category`).toEqual([true, true]);
      expect(await cutLines(page), `${locale}: no text line cut at the top edge`).toEqual([]);
      await check(page, `${locale} settings`, { height, pinned: false });
      // Escape folds the settings; the button that holds the focus is on the screen.
      await page.keyboard.press('Escape');
      await rest(page);
      await expect(more).toBeFocused();
      expect((await visible(page, [`${BOX} ${MORE}`]))[0], `${locale}: settings button after Escape`).toMatchObject({ full: true });
    }
  });
}

/** Header controls that the banner reaches into, or that something else covers at any of five points. */
const coveredHeader = (page: Page) =>
  page.evaluate((box) => {
    const banner = document.querySelector(box)!.getBoundingClientRect().top;
    return ['.brand', '.nav-toggle'].flatMap((s) => {
      const el = document.querySelector<HTMLElement>(`.site-header ${s}`)!;
      const r = el.getBoundingClientRect();
      const points = [[0.5, 0.5], [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]];
      const free = r.height > 0 && r.top >= 0 && r.bottom <= banner && points.every(([x, y]) => el.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)));
      return free ? [] : [`${s} ${Math.round(r.top)}-${Math.round(r.bottom)}, banner from ${Math.round(banner)}`];
    });
  }, BOX);

for (const [width, height] of [[320, 480], [320, 568], [320, 640], [360, 640], [375, 667], [390, 844], [568, 320], [640, 320], [844, 390]] as const) {
  for (const zoom of [100, 200]) {
    test(`header at ${width} x ${height}, ${zoom} % text: the banner leaves the logo and the menu button free`, async ({ page }) => {
      for (const locale of LOCALES) {
        await start(page, locale, width, height, zoom);
        expect(await coveredHeader(page), `${locale} first view`).toEqual([]);
        const more = page.locator(`${BOX} ${MORE}`);
        await more.click();
        await rest(page);
        await expect(more).toHaveAttribute('aria-expanded', 'true');
        expect(await coveredHeader(page), `${locale} settings`).toEqual([]);
        // A press opens the menu (Playwright refuses it while something covers the button), and a second one brings
        // the same banner back.
        const top = () => page.locator(BOX).evaluate((el) => Math.round(el.getBoundingClientRect().top));
        const before = await top();
        const toggle = page.locator('.nav-toggle');
        await toggle.click();
        await expect(toggle, locale).toHaveAttribute('aria-expanded', 'true');
        await toggle.click();
        await expect(toggle, locale).toHaveAttribute('aria-expanded', 'false');
        await rest(page);
        expect(await top(), `${locale}: banner after the menu`).toBe(before);
        expect(await coveredHeader(page), `${locale} after the menu`).toEqual([]);
      }
    });
  }
}

test('a menu left open while the window becomes wide: the banner reads the wide header', async ({ page }) => {
  await start(page, 'de', 390, 844, 100);
  await page.locator('.nav-toggle').click();
  await expect(page.locator('.nav-toggle')).toHaveAttribute('aria-expanded', 'true');
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('.nav-toggle')).toBeHidden();
  await expect.poll(() => page.evaluate((box) => parseFloat(document.querySelector<HTMLElement>(box)!.style.getPropertyValue('--consent-header')) - document.querySelector<HTMLElement>('.site-header')!.offsetHeight, BOX)).toBe(0);
});

// The 404 page has no menu; its header holds the logo and a list of languages, which is tall with large text.
for (const [width, height] of [[320, 480], [320, 640], [390, 844], [568, 320], [640, 320]] as const) {
  for (const zoom of [100, 200]) {
    test(`404 page at ${width} x ${height}, ${zoom} % text: the logo stays free, each banner button fits and each header link can be seen`, async ({ page, browserName }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/404.html');
      await arrived(page);
      if (zoom !== 100) await page.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, zoom);
      await rest(page);
      const m = await page.evaluate((box) => {
        const banner = document.querySelector<HTMLElement>(box)!;
        return {
          top: banner.getBoundingClientRect().top, height: banner.clientHeight,
          logo: document.querySelector('.site-header .brand')!.getBoundingClientRect().bottom,
          button: Math.max(...[...banner.querySelectorAll('button')].map((b) => b.offsetHeight)),
        };
      }, BOX);
      expect(m.top, 'below the logo').toBeGreaterThanOrEqual(m.logo - 0.5);
      expect(m.height, 'room for a whole button').toBeGreaterThanOrEqual(m.button);
      const covered: string[] = [];
      const reached = new Set<string>();
      await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus({ preventScroll: true }); });
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press(tabKeys(browserName).next);
        await page.waitForTimeout(60);
        const at = await page.evaluate((box) => {
          const el = document.activeElement as HTMLElement;
          if (!el.closest('.site-header')) return null;
          const r = el.getBoundingClientRect();
          const free = r.top >= -0.5 && r.bottom <= document.querySelector(box)!.getBoundingClientRect().top + 0.5;
          return { link: el.getAttribute('class') + (el.getAttribute('hreflang') ?? ''), free, where: `${el.textContent!.trim()} ${Math.round(r.top)}-${Math.round(r.bottom)}` };
        }, BOX);
        if (at) reached.add(at.link);
        if (at && !at.free) covered.push(at.where);
      }
      expect(reached.size, 'the logo and the three languages got the focus').toBe(4);
      expect(covered, 'focused header links behind the banner').toEqual([]);
      // With the settings open the logo stays free too, and each button can be scrolled into view as a whole.
      await page.locator(`${BOX} ${MORE}`).click();
      await rest(page);
      expect(await page.evaluate((box) => document.querySelector(box)!.getBoundingClientRect().top - document.querySelector('.site-header .brand')!.getBoundingClientRect().height, BOX), 'settings: room for the logo').toBeGreaterThanOrEqual(-0.5);
      const buttons = page.locator(`${BOX} button:visible`);
      for (let i = 0; i < await buttons.count(); i++) {
        await buttons.nth(i).evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
        expect(await buttons.nth(i).evaluate((b, box) => {
          const r = b.getBoundingClientRect(), c = document.querySelector(box)!.getBoundingClientRect();
          return r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5;
        }, BOX), `settings: button ${i} shows whole`).toBe(true);
      }
    });
  }
}

for (const [width, height, zoom] of [[320, 480, 100], [568, 320, 100], [320, 640, 200], [640, 320, 200]] as const) {
  test(`banner at ${width} x ${height}, ${zoom} % text: Tab brings every control into view`, async ({ page, browserName }) => {
    const keys = tabKeys(browserName);
    await start(page, 'de', width, height, zoom);
    await page.locator(`${BOX} ${MORE}`).click();
    await rest(page);
    await page.locator(`${BOX} h2`).focus();
    // Policy link, two optional categories, four buttons; then the same way back.
    for (const [key, steps] of [[keys.next, 7], [keys.prev, 6]] as const) {
      for (let i = 0; i < steps; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(50);
        const seen = await page.evaluate((selector) => {
          const el = document.activeElement as HTMLElement;
          const r = el.getBoundingClientRect();
          let top = 0, bottom = innerHeight;
          for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) {
            if (getComputedStyle(x).overflowY === 'visible') continue;
            top = Math.max(top, x.getBoundingClientRect().top);
            bottom = Math.min(bottom, x.getBoundingClientRect().bottom);
          }
          return { inside: !!el.closest(selector), full: r.top >= top - 1 && r.bottom <= bottom + 1, name: el.textContent || el.dataset.category };
        }, BOX);
        expect(seen, `${key} ${i + 1}: ${seen.name}`).toMatchObject({ inside: true, full: true });
      }
    }
  });
}

test('the banner follows a turned screen and a text size changed while it is open', async ({ page }) => {
  await start(page, 'de', 320, 640, 100);
  await page.locator(`${BOX} ${MORE}`).click();
  for (const [width, height, zoom] of [[640, 320, 100], [640, 320, 200], [390, 844, 200], [390, 844, 100], [320, 480, 100]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, zoom);
    await rest(page);
    await check(page, `${width} x ${height} at ${zoom} %`, { height, pinned: false });
  }
});

for (const [width, height] of [[390, 844], [768, 700], [768, 1024], [1024, 600], [1024, 768], [1280, 720], [1440, 650], [1440, 820], [1920, 700], [1920, 900]] as const) {
  test(`settings opened at ${width} x ${height}: the first optional category shows, no text line is cut`, async ({ page }) => {
    for (const locale of LOCALES) {
      await start(page, locale, width, height, 100);
      await page.locator(`${BOX} ${MORE}`).click();
      await rest(page);
      expect((await visible(page, [OPTION_NAME, OPTION_CONTROL].map((s) => `${BOX} ${s}`))).map((o) => o.full), locale).toEqual([true, true]);
      expect(await cutLines(page), locale).toEqual([]);
    }
  });
}

// The banner may reach up to the header with very large text, so the skip links must lie above it.
for (const [width, height, zoom] of [[320, 480, 100], [568, 320, 100], [1366, 768, 100], [320, 640, 200], [390, 844, 200], [640, 320, 200]] as const) {
  test(`skip links at ${width} x ${height}, ${zoom} % text: each one shows above the banner on a first visit`, async ({ page, browserName }) => {
    const keys = tabKeys(browserName);
    await start(page, 'de', width, height, zoom);
    for (const link of ['.skip-link', '.skip-link-consent']) {
      await page.keyboard.press(keys.next);
      await expect(page.locator(link)).toBeFocused();
      const onTop = await page.locator(link).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [0.1, 0.5, 0.9].map((x) => el.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2)));
      });
      expect(onTop, link).toEqual([true, true, true]);
      expect(await page.locator(link).evaluate((el) => el.getBoundingClientRect().top), `${link}: top edge on the screen`).toBeGreaterThanOrEqual(0);
      // The link stands out from the header, and from a banner that reaches up to it.
      for (const behind of await page.locator(`.site-header, ${BOX}[data-consent-whole]`).evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))) {
        await expect(page.locator(link), `${link}: surface`).not.toHaveCSS('background-color', behind);
      }
      expect(await focusIndicatorProblem(page), `${link}: focus mark`).toBe('');
    }
    await page.keyboard.press('Enter');
    await expect(page.locator(`${BOX} h2`)).toBeFocused();
    expect((await visible(page, [`${BOX} h2`]))[0]).toMatchObject({ full: true, hit: true });
  });
}

for (const [width, height, zoom] of [[320, 480, 100], [568, 320, 100], [320, 640, 200], [640, 320, 200]] as const) {
  test(`page end at ${width} x ${height}, ${zoom} % text: the whole footer scrolls above the banner, and the room goes with it`, async ({ page }) => {
    await start(page, 'de', width, height, zoom);
    const measure = () => page.evaluate((selector) => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      const lines = [...document.querySelectorAll('footer a, footer p, footer li, footer button')].map((e) => e.getBoundingClientRect()).filter((r) => r.height);
      return { footer: Math.max(...lines.map((r) => r.bottom)), banner: document.querySelector(selector)!.getBoundingClientRect().top, room: parseFloat(getComputedStyle(document.body).paddingBottom) };
    }, BOX);
    const m = await measure();
    expect(m.footer, 'last footer line').toBeLessThanOrEqual(m.banner + 1);
    // Taller with the settings open: the room follows.
    await page.locator(`${BOX} ${MORE}`).click();
    await rest(page);
    const open = await measure();
    expect(open.footer, 'last footer line, settings open').toBeLessThanOrEqual(open.banner + 1);
    await page.locator(`${BOX} ${REJECT}`).click();
    await expect(page.locator(BOX)).toBeHidden();
    expect((await measure()).room, 'room after the decision').toBe(0);
  });

  test(`page focus at ${width} x ${height}, ${zoom} % text: the banner does not cover the focused link`, async ({ page, browserName }) => {
    const keys = tabKeys(browserName);
    await start(page, 'de', width, height, zoom);
    const covered: string[] = [];
    // The error is rare, so the rule against it is checked at each step as well (motion.css): on with the keyboard, off with the mouse.
    const anchoring = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('overflow-anchor'));
    const anchored: number[] = [];
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press(keys.next);
      const look = () => page.evaluate((selector) => {
        const el = document.activeElement as HTMLElement;
        const top = document.querySelector(selector)!.getBoundingClientRect().top;
        if (el === document.body || el.closest(selector)) return '';
        const r = el.getBoundingClientRect();
        // A link taller than the free strip only has to start inside it.
        const hidden = r.height <= top ? r.bottom > top + 1 : r.top >= top;
        return hidden ? `${(el.textContent || el.tagName).trim().slice(0, 40)} ${Math.round(r.top)}-${Math.round(r.bottom)}, banner from ${Math.round(top)}` : '';
      }, BOX);
      // WebKit scrolls to the focused element after the key press has returned.
      await expect.poll(look, { timeout: 2000 }).toBe('').catch(() => undefined);
      const problem = await look();
      if (problem) covered.push(problem);
      if (await page.evaluate(() => document.activeElement !== document.body) && await anchoring() !== 'none') anchored.push(i);
    }
    expect(covered).toEqual([]);
    expect(anchored, 'steps with scroll anchoring on').toEqual([]);
    // Focus inside the banner leaves the page where it is.
    const before = await page.evaluate(() => scrollY);
    await page.locator(`${BOX} ${ACCEPT}`).focus();
    await page.keyboard.press(keys.next);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => scrollY)).toBe(before);
    // Pointer input ends keyboard mode while the focus stays.
    await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    expect(await anchoring(), 'scroll anchoring after pointer input').toBe('auto');
  });
}
