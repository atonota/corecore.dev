// The place where the visitor reads is kept (approved finding, 28 December 2026). After a cookie choice and after the
// link to the content, the main content holds the focus while the page may stand anywhere. Before, the next Tab
// went to the first link of the main content, so the page jumped back to its start.
import { expect, test, type Page } from '@playwright/test';
import { UNDECIDED_CONSENT } from '../playwright.config';
import { blockVendors, open } from './helpers';

test.use({ storageState: UNDECIDED_CONSENT });

// WebKit under test, on a busy machine, sends some presses after a scroll to another place than the one under the
// pointer. Such a press says nothing about the page, so it is made again until it lands in the main content where the pointer stands.
async function pressAt(page: Page, x: number, y: number) {
  await expect.poll(async () => {
    await page.evaluate(() => addEventListener('mousedown', (e) => { document.documentElement.dataset.hit = String(e.target === document.elementFromPoint(e.clientX, e.clientY) && !!(e.target as Element).closest('main')); }, { once: true, capture: true }));
    await page.mouse.click(x, y);
    return page.evaluate(() => document.documentElement.dataset.hit);
  }, { message: 'the press lands in the main content where the pointer stands' }).toBe('true');
}

const REJECT = '[data-consent-none]';
const BANNER = '#consent-banner';
const VIEWS = [[320, 640], [640, 320], [1280, 800]] as const;
// WebKit follows Safari: Tab alone passes links over, Alt+Tab reaches them.
const keys = (browserName: string) => (browserName === 'webkit' ? { next: 'Alt+Tab', prev: 'Alt+Shift+Tab' } : { next: 'Tab', prev: 'Shift+Tab' });

async function arrive(page: Page, path: string, [width, height]: readonly [number, number], reducedMotion: 'reduce' | 'no-preference' = 'reduce') {
  await blockVendors(page.context());
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion });
  await page.goto('about:blank');
  await open(page, path);
  await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (key.includes('consent')) localStorage.removeItem(key); });
  await open(page, path);
  await expect(page.locator(BANNER)).toHaveAttribute('data-shown', '');
}

/** Scrolls to a share of the page (0 start, 1 end) and gives the reached position. */
const scrollTo = async (page: Page, share: number) => {
  await page.evaluate((s) => window.scrollTo({ top: s * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }), share);
  await page.waitForTimeout(150);
  return page.evaluate(() => scrollY);
};

/**
 * Numbers every control the Tab key can reach, in the order of the document, and names the one that Tab has to
 * reach: the first one on the screen that shows at least half of itself or fills at least half of the screen below the
 * header. Without one on the screen it is the next one below. Boxes that stick beside the text do not count.
 */
const plan = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main')!;
    const header = Math.max(0, document.querySelector('.site-header')!.getBoundingClientRect().bottom);
    // Out of the start of the page the scroll padding counts too: the browser never leaves a focused control in it.
    const line = main.getBoundingClientRect().top >= header ? header : Math.max(header, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
    const all = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter(
      (el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert]'),
    );
    all.forEach((el, i) => el.setAttribute('data-nr', String(i)));
    const after = all.filter((el) => main.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const sticks = (el: Element | null): boolean => !!el && el !== main && (getComputedStyle(el).position === 'sticky' || sticks(el.parentElement));
    const below = after.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > line && r.bottom - line >= Math.min(r.height, innerHeight - line) / 2 && !sticks(el);
    });
    const target = below.find((el) => el.getBoundingClientRect().top < innerHeight) ?? below[0];
    const r = target.getBoundingClientRect();
    return { target: Number(target.dataset.nr), shown: r.top >= line && r.bottom <= innerHeight, height: r.height, lift: Math.max(0, line - r.top) };
  });
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const r = el.getBoundingClientRect();
    return { nr: Number(el.dataset.nr ?? -1), text: el.textContent!.trim().slice(0, 40), seen: r.bottom > 0 && r.top < innerHeight, y: scrollY };
  });
/** The page is left as it was: no helper attribute stays behind. */
const tabindexes = (page: Page) => page.evaluate(() => [...document.querySelectorAll('main, main [tabindex]')].map((el) => `${el.tagName}.${el.className} ${el.getAttribute('tabindex')}`));

for (const view of VIEWS) {
  for (const path of ['tr', 'de/produkte/sdk', 'tr/kaynaklar/katmanli-mimari']) {
    test(`${path} ${view.join(' x ')}: after a cookie choice Tab goes on from the place on the screen`, async ({ page, browserName }) => {
      const { next, prev } = keys(browserName);
      for (const share of [0, 0.3, 0.55, 0.8, 1]) {
        for (const key of [next, prev]) {
          await arrive(page, path, view);
          await page.keyboard.press(next);
          await page.locator(REJECT).focus();
          const y = await scrollTo(page, share);
          await page.keyboard.press('Enter');
          await expect(page.locator(BANNER)).toBeHidden();
          const where = `${share} ${key}`;
          // At the end of the page the main content is out of view and the footer link takes the focus (focus-main.spec.ts).
          if (await page.locator('footer [data-consent-open-link]').evaluate((el) => el === document.activeElement)) continue;
          await expect(page.locator('main'), where).toBeFocused();
          // The banner leaves room at the end of the page; without it the last position may be a little higher.
          const kept = await page.evaluate(() => scrollY);
          if (share < 1) expect(Math.abs(kept - y), where).toBeLessThanOrEqual(1);
          const before = await tabindexes(page);
          const p = await plan(page);
          await page.keyboard.press(key);
          await page.waitForTimeout(100);
          const f = await focused(page);
          expect(f.seen, `${where}: "${f.text}" is on the screen`).toBe(true);
          if (key === next) {
            expect(f.nr, `${where}: "${f.text}"`).toBe(p.target);
            // A control that already shows moves nothing; one that is cut off comes into view.
            if (p.shown) expect(Math.abs(f.y - kept), `${where}: the page stays`).toBeLessThanOrEqual(view[1] / 4);
            else expect(f.y, `${where}: never back`).toBeGreaterThanOrEqual(kept - p.height);
          } else expect(f.nr, `${where}: "${f.text}"`).toBe(p.target - 1);
          expect(await tabindexes(page), where).toEqual(before);
        }
      }
    });
  }

  test(`${view.join(' x ')}: after the link to the content and some scrolling Tab goes on from the place on the screen`, async ({ page, browserName }) => {
    const { next, prev } = keys(browserName);
    for (const share of [0, 0.5, 1]) {
      for (const key of [next, prev]) {
        await arrive(page, 'tr', view);
        await page.locator(REJECT).click();
        await expect(page.locator(BANNER)).toBeHidden();
        await page.keyboard.press(next);
        await page.locator('.skip-link').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('main')).toBeFocused();
        await page.waitForTimeout(300);
        if (share) await scrollTo(page, share);
        const p = await plan(page);
        await page.keyboard.press(key);
        await page.waitForTimeout(100);
        const f = await focused(page);
        expect(f.seen, `${share} ${key}`).toBe(true);
        expect(f.nr, `${share} ${key}: "${f.text}"`).toBe(key === next ? p.target : p.target - 1);
      }
    }
  });
}

// Every place of the page, with cards, tables, opened and closed questions, media and side columns.
for (const [width, height] of VIEWS) {
  test(`${width} x ${height}: from every place Tab and Shift+Tab go to the next and the previous control`, async ({ page, browserName }) => {
    const { next, prev } = keys(browserName);
    const wrong: string[] = [];
    for (const path of ['tr', 'de/produkte/sdk', 'tr/kaynaklar/katmanli-mimari']) {
      await arrive(page, path, [width, height]);
      await page.locator(REJECT).click();
      await expect(page.locator(BANNER)).toBeHidden();
      await page.evaluate(() => document.querySelectorAll('main details').forEach((el, i) => ((el as HTMLDetailsElement).open = i % 3 === 1)));
      const end = await page.evaluate(() => document.querySelector('main')!.getBoundingClientRect().bottom + scrollY - 40);
      const places = 25;
      for (let i = 1; i <= places; i++) {
        for (const key of [next, prev]) {
          await page.evaluate((top) => {
            const main = document.querySelector<HTMLElement>('main')!;
            (document.activeElement as HTMLElement).blur();
            window.scrollTo({ top, behavior: 'instant' });
            main.focus({ preventScroll: true });
          }, (end * i) / places);
          await page.waitForTimeout(30);
          const p = await plan(page);
          await page.keyboard.press(key);
          const f = await focused(page);
          const goal = key === next ? p.target : p.target - 1;
          if (f.nr !== goal) wrong.push(`${path} ${i} ${key}: ${f.nr} "${f.text}" instead of ${goal}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
}

// The list "On this page" sticks beside a long text. It stands before the text in the document, so its links would send
// the visitor away from the text.
test('a long text with a list that sticks beside it: Tab after Tab never goes up', async ({ page, browserName }) => {
  const { next } = keys(browserName);
  await arrive(page, 'tr/yasal/cerezler', [1280, 800]);
  await page.keyboard.press(next);
  await page.locator(REJECT).focus();
  await scrollTo(page, 0.5);
  await page.keyboard.press('Enter');
  await expect(page.locator(BANNER)).toBeHidden();
  await expect(page.locator('main')).toBeFocused();
  expect(await page.evaluate(() => [...document.querySelectorAll('main a[href]')].some((a) => {
    const r = a.getBoundingClientRect();
    let box: Element | null = a;
    while (box && getComputedStyle(box).position !== 'sticky') box = box.parentElement;
    return !!box && r.top > 0 && r.bottom < innerHeight;
  })), 'links of the sticky list are on the screen').toBe(true);
  let y = await page.evaluate(() => scrollY);
  const p = await plan(page);
  for (let i = 1; i <= 14; i++) {
    await page.keyboard.press(next);
    await page.waitForTimeout(60);
    const f = await focused(page);
    if (i === 1) expect(f.nr).toBe(p.target);
    // The first control may touch or cross the upper edge; then the browser shows it whole, with the page's scroll padding.
    expect(f.y, `Tab ${i}: "${f.text}"`).toBeGreaterThanOrEqual(y - (i === 1 ? p.lift + 1 : 1));
    y = f.y;
  }
});

// A wide table scrolls sideways in its own box, which takes the focus. It can be much higher than the screen.
for (const [width, height] of VIEWS) {
  test(`${width} x ${height}: a table higher than the screen gets the focus while it fills the screen`, async ({ page, browserName }) => {
    await arrive(page, 'tr', [width, height]);
    await page.locator(REJECT).click();
    await expect(page.locator(BANNER)).toBeHidden();
    const y = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>('main')!;
      const box = document.createElement('div');
      box.id = 'tall';
      box.tabIndex = 0;
      box.style.cssText = 'overflow-x: auto; height: 3000px';
      box.innerHTML = '<div style="width: 3000px; height: 2900px"></div>';
      main.children[1].before(box);
      // Two thirds of the table are above the screen: its middle too.
      const top = Math.round(box.getBoundingClientRect().top + scrollY + 2000);
      (document.activeElement as HTMLElement).blur();
      window.scrollTo({ top, behavior: 'instant' });
      main.focus({ preventScroll: true });
      return scrollY;
    });
    await page.keyboard.press(keys(browserName).next);
    await expect(page.locator('#tall')).toBeFocused();
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(1);
  });
}

test('with moving content the place is kept as well', async ({ page, browserName }) => {
  await arrive(page, 'tr', [1280, 800], 'no-preference');
  await page.keyboard.press(keys(browserName).next);
  await page.locator(REJECT).focus();
  await scrollTo(page, 0.5);
  await page.keyboard.press('Enter');
  await expect(page.locator(BANNER)).toBeHidden();
  await page.waitForTimeout(900);
  const p = await plan(page);
  await page.keyboard.press(keys(browserName).next);
  expect((await focused(page)).nr).toBe(p.target);
});

// A press on the text gives the main content the focus too. The browser then goes on from that text by itself.
test('after a press on the text Tab goes on from that text, not from the top of the screen', async ({ page, browserName }) => {
  await arrive(page, 'tr', [1280, 800]);
  await page.locator(REJECT).click();
  await expect(page.locator(BANNER)).toBeHidden();
  await scrollTo(page, 0.5);
  // The lowest heading or paragraph on the screen that has a control above it on the screen.
  const point = await page.evaluate(() => {
    const line = document.querySelector('.site-header')!.getBoundingClientRect().bottom;
    const texts = [...document.querySelectorAll<HTMLElement>('main :is(h2, h3, p)')].filter((el) => {
      const r = el.getBoundingClientRect();
      return !el.closest('a, button, summary') && document.elementFromPoint(r.left + 4, r.top + 8) === el && r.top > line && r.bottom < innerHeight && r.width > 0;
    });
    const el = texts.reverse().find((t) => [...document.querySelectorAll('main a[href]')].some((a) => {
      const r = a.getBoundingClientRect();
      return r.top > line && a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING;
    }))!;
    el.setAttribute('data-pressed', '');
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getClientRects()[0];
    return { x: r.left + 4, y: r.top + r.height / 2 };
  });
  await pressAt(page, point.x, point.y);
  await page.keyboard.press(keys(browserName).next);
  expect(await page.evaluate(() => !!(document.querySelector('[data-pressed]')!.compareDocumentPosition(document.activeElement!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
});

// A press inside a sentence: the place of the press counts, not the whole paragraph. The press stands before or after
// a link of the same paragraph.
for (const [width, height] of [[320, 640], [1280, 800]] as const) {
  for (const side of ['before', 'after'] as const) {
    test(`${width} x ${height}: after a press on the words ${side} a link Tab and Shift+Tab go on from those words`, async ({ page, browserName }) => {
      const { next, prev } = keys(browserName);
      await arrive(page, 'tr/yasal/gizlilik', [width, height]);
      await page.locator(REJECT).click();
      await expect(page.locator(BANNER)).toBeHidden();
      for (const key of [next, prev]) {
        const spot = await page.evaluate((side) => {
          const stops = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter((el) => el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }));
          stops.forEach((el, i) => el.setAttribute('data-nr', String(i)));
          const link = [...document.querySelectorAll<HTMLElement>('main p a[href]')].find((a) => [a.previousSibling, a.nextSibling].every((n) => n?.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 8))!;
          link.scrollIntoView({ block: 'center', behavior: 'instant' });
          const text = (side === 'before' ? link.previousSibling : link.nextSibling) as Text;
          const range = document.createRange();
          range.setStart(text, side === 'before' ? text.length - 5 : 4);
          range.setEnd(text, side === 'before' ? text.length - 4 : 5);
          const r = range.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, link: Number(link.dataset.nr) };
        }, side);
        await pressAt(page, spot.x, spot.y);
        await expect(page.locator('main')).toBeFocused();
        const y = await page.evaluate(() => scrollY);
        await page.keyboard.press(key);
        await page.waitForTimeout(100);
        const f = await focused(page);
        const first = side === 'before' ? spot.link : spot.link + 1;
        expect(f.nr, `${key}: "${f.text}"`).toBe(key === next ? first : first - 1);
        if (f.nr === spot.link) expect(f.y, 'the page stays').toBe(y);
      }
      // The words have left the screen: the place on the screen counts again.
      const words = await page.evaluate(() => {
        const link = [...document.querySelectorAll<HTMLElement>('main p a[href]')].find((a) => [a.previousSibling, a.nextSibling].every((n) => n?.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 8))!;
        link.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = document.createRange();
        r.setStart(link.nextSibling!, 4);
        r.setEnd(link.nextSibling!, 5);
        const b = r.getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      });
      await pressAt(page, words.x, words.y);
      await scrollTo(page, 0.9);
      const p = await plan(page);
      await page.keyboard.press(next);
      expect((await focused(page)).nr).toBe(p.target);
    });
  }

  test(`${width} x ${height}: after a press beside the text Tab stays on the screen`, async ({ page, browserName }) => {
    await arrive(page, 'tr', [width, height]);
    await page.locator(REJECT).click();
    await expect(page.locator(BANNER)).toBeHidden();
    for (const share of [0.3, 0.5, 0.7]) {
      await scrollTo(page, share);
      const y = await page.evaluate(() => scrollY);
      await pressAt(page, 3, height / 2);
      await page.keyboard.press(keys(browserName).next);
      await page.waitForTimeout(100);
      const f = await focused(page);
      expect(f.seen, `${share}: "${f.text}"`).toBe(true);
      expect(f.y, `${share}: "${f.text}" never back`).toBeGreaterThanOrEqual(y - height / 2);
    }
  });
}

// A press on empty room: the text stands beside a list that sticks. The list is not the place where the visitor reads.
for (const spot of ['between the columns', 'under the list', 'at the edge'] as const) {
  test(`after a press ${spot} Tab leaves the sticky list out and never goes up`, async ({ page, browserName }) => {
    await arrive(page, 'tr/yasal/gizlilik', [1280, 800]);
    await page.locator(REJECT).click();
    await expect(page.locator(BANNER)).toBeHidden();
    await scrollTo(page, 0.5);
    const at = await page.evaluate((spot) => {
      const stuck = [...document.querySelectorAll<HTMLElement>('main *')].find((el) => getComputedStyle(el).position === 'sticky' && el.querySelector('a[href]') && el.getBoundingClientRect().width > 0)!;
      stuck.setAttribute('data-stuck', '');
      const list = stuck.getBoundingClientRect();
      const text = [...document.querySelectorAll('main p')].map((p) => p.getBoundingClientRect()).find((r) => r.width > 0 && r.top > 0 && r.bottom < innerHeight && (r.right <= list.left || r.left >= list.right))!;
      if (spot === 'at the edge') return { x: 3, y: innerHeight / 2 };
      if (spot === 'under the list') return { x: list.left + list.width / 2, y: Math.min(innerHeight - 5, list.bottom + 20) };
      return { x: text.right <= list.left ? list.left - 8 : list.right + 8, y: innerHeight / 2 };
    }, spot);
    await pressAt(page, at.x, at.y);
    await expect(page.locator('main')).toBeFocused();
    let y = await page.evaluate(() => scrollY);
    for (let i = 1; i <= 6; i++) {
      await page.keyboard.press(keys(browserName).next);
      await page.waitForTimeout(60);
      const f = await focused(page);
      if (i === 1) expect(await page.evaluate(() => !document.activeElement!.closest('[data-stuck]')), f.text).toBe(true);
      expect(f.y, `Tab ${i}: "${f.text}"`).toBeGreaterThanOrEqual(y - (i === 1 ? 120 : 1));
      y = f.y;
    }
  });
}

// The browser may put the place of a press right behind a link into the link's own text.
for (const where of ['on the empty rest of the line', 'on the first letter behind the link', 'beside the text'] as const) {
  test(`a press ${where}: Tab does not go back to the link`, async ({ page, browserName }) => {
    const { next, prev } = keys(browserName);
    await arrive(page, 'tr/yasal/gizlilik', [1280, 800]);
    await page.locator(REJECT).click();
    await expect(page.locator(BANNER)).toBeHidden();
    for (const key of [next, prev]) {
      const spot = await page.evaluate((where) => {
        const link = document.querySelector<HTMLElement>('[data-last]') ?? [...document.querySelectorAll<HTMLElement>('main p a[href]')].find((a) => [a.previousSibling, a.nextSibling].every((n) => n?.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 8))!;
        link.setAttribute('data-last', '');
        // The words of a link may lie deeper than the link itself, as in an e-mail address.
        if (!link.firstElementChild) link.innerHTML = `<span>${link.innerHTML}</span>`;
        if (where !== 'on the first letter behind the link') while (link.nextSibling) link.nextSibling.remove();
        // The text ends with the link, so the press lands on the box around the text.
        if (where === 'beside the text') link.closest('p')!.style.width = 'fit-content';
        const stops = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter((el) => el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }));
        stops.forEach((el, i) => el.setAttribute('data-nr', String(i)));
        link.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = [...link.getClientRects()].at(-1)!;
        return { x: r.right + (where === 'on the first letter behind the link' ? 2 : 20), y: r.top + r.height / 2, link: Number(link.dataset.nr) };
      }, where);
      await pressAt(page, spot.x, spot.y);
      await expect(page.locator('main')).toBeFocused();
      await page.keyboard.press(key);
      await page.waitForTimeout(100);
      const f = await focused(page);
      expect(f.nr, `${key}: "${f.text}"`).toBe(key === next ? spot.link + 1 : spot.link);
    }
  });
}

// The line begins with a link, and the press lands on the room left of it: that link is the next one to read.
test('a press left of a line that begins with a link: Tab goes to that link', async ({ page, browserName }) => {
  const { next, prev } = keys(browserName);
  await arrive(page, 'tr/yasal/gizlilik', [1280, 800]);
  await page.locator(REJECT).click();
  await expect(page.locator(BANNER)).toBeHidden();
  for (const key of [next, prev]) {
    const spot = await page.evaluate(() => {
      document.getElementById('begin')?.remove();
      const box = document.createElement('div');
      box.id = 'begin';
      box.style.cssText = 'padding:300px 80px 900px';
      box.innerHTML = '<p><a href="#a">one</a></p><p><a id="first" href="#b"><span>two</span></a> and more words</p><p><a href="#c">three</a></p>';
      document.getElementById('main')!.append(box);
      const link = document.getElementById('first')!;
      link.scrollIntoView({ block: 'center', behavior: 'instant' });
      const stops = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex]')].filter((el) => el.tabIndex >= 0 && el.checkVisibility({ visibilityProperty: true }));
      stops.forEach((el, i) => el.setAttribute('data-nr', String(i)));
      const r = link.getBoundingClientRect();
      return { x: r.left - 20, y: r.top + r.height / 2, link: Number(link.dataset.nr) };
    });
    await pressAt(page, spot.x, spot.y);
    await expect(page.locator('main')).toBeFocused();
    await page.keyboard.press(key);
    await page.waitForTimeout(100);
    const f = await focused(page);
    expect(f.nr, `${key}: "${f.text}"`).toBe(key === next ? spot.link : spot.link - 1);
  }
});

// The line begins with a stop and the press lands on the room left of it: that stop is the next one to read.
const PICTURE = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M0 0h20v20H0z"/></svg>';
const STARTS = {
  link: '<p><a id="begin" href="#t"><b>first words</b></a> and more words</p>',
  'link with a space first': '<p><a id="begin" href="#t"> first words</a> and more words</p>',
  'link with a space before its label': '<p><a id="begin" href="#t"> <span>first words</span></a> and more words</p>',
  'link with a picture first': `<p><a id="begin" href="#t">${PICTURE}<span>first words</span></a> and more words</p>`,
  'row with a picture first': `<p><a id="begin" href="#t" style="display:inline-flex">${PICTURE} <span>first words</span></a></p>`,
  question: '<details><summary id="begin"><span>first words</span></summary><p>answer</p></details>',
};
for (const [name, html] of Object.entries(STARTS)) {
  test(`a press left of a line that begins with a ${name}: Tab goes to it, unless the visitor has scrolled on`, async ({ page, browserName }) => {
    const { next, prev } = keys(browserName);
    await arrive(page, 'tr/yasal/gizlilik', [1280, 800]);
    await page.locator(REJECT).click();
    await expect(page.locator(BANNER)).toBeHidden();
    await page.evaluate((start) => {
      const box = document.createElement('div');
      box.style.cssText = 'padding:1500px 0 1500px 80px';
      box.innerHTML = start;
      document.getElementById('main')!.append(box);
      const begin = document.getElementById('begin')!.closest('p, details')!;
      for (const [id, away] of [['above', -1000], ['below', 1000]] as const) {
        const link = Object.assign(document.createElement('a'), { id, href: '#x', textContent: id });
        link.style.cssText = `position:absolute;margin-top:${away}px`;
        begin[away < 0 ? 'before' : 'after'](link);
      }
    }, html);
    await page.waitForTimeout(300);
    for (const [scroll, press, reached] of [[0, next, 'begin'], [0, prev, 'above'], [-1000, next, 'above'], [1000, prev, 'begin']] as const) {
      await page.locator('#begin').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(150);
      const box = (await page.locator('#begin').boundingBox())!;
      await pressAt(page, box.x - 40, box.y + box.height / 2);
      await expect(page.locator('main')).toBeFocused();
      await page.waitForTimeout(300);
      await page.evaluate((y) => scrollBy({ top: y, behavior: 'instant' }), scroll);
      await page.waitForTimeout(100);
      await page.keyboard.press(press);
      await expect(page.locator(`#${reached}`), `scrolled by ${scroll}, ${press}`).toBeFocused({ timeout: 2000 });
    }
  });
}

// The press lands on the room between two lines that begin with a link, or between two closed questions: the upper one
// is passed.
const ROWS = {
  questions: (id: string) => `<details><summary id="${id}">${id} question</summary><p>answer</p></details>`,
  links: (id: string) => `<p><a id="${id}" href="#x">${id} link</a> and more words</p>`,
};
for (const [width, height] of [[320, 640], [1280, 800]] as const) for (const [name, row] of Object.entries(ROWS)) {
  test(`a press between two ${name} at ${width}: Tab goes to the lower one, Shift+Tab to the upper one`, async ({ page, browserName }) => {
    const { next, prev } = keys(browserName);
    await arrive(page, 'tr/yasal/gizlilik', [width, height]);
    await page.locator(REJECT).click();
    await expect(page.locator(BANNER)).toBeHidden();
    await page.evaluate((rows) => {
      const box = document.createElement('div');
      box.style.cssText = 'padding:1000px 0 1000px 60px';
      box.innerHTML = rows;
      document.getElementById('main')!.append(box);
      document.getElementById('upper')!.scrollIntoView({ block: 'center', behavior: 'instant' });
    }, `${row('upper')}<div style="height:60px"></div>${row('lower')}`);
    await page.waitForTimeout(300);
    for (const below of [12, 30, 50]) {
      for (const [press, reached] of [[next, 'lower'], [prev, 'upper']] as const) {
        const upper = (await page.locator('#upper').boundingBox())!;
        await pressAt(page, upper.x - 20, upper.y + upper.height + below);
        await expect(page.locator('main')).toBeFocused();
        await page.keyboard.press(press);
        await expect(page.locator(`#${reached}`), `${below} px below, ${press}`).toBeFocused({ timeout: 2000 });
      }
    }
  });
}
