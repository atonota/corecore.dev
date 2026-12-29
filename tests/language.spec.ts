// Language window: a first-time visitor is offered a guessed language and confirms it. The site never
// changes the language by itself, asks once, keeps the answer on the device and sends no request for it.
// The shared logic lives in the bulunabilirlik package; these tests check it through the real pages.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { BASE_URL } from '../playwright.config';
import { SITE_BASE } from '../src/site.config.mjs';
import { blockVendors, focusIndicatorProblem, open, pageOverflow, ready, smallText, tabKeys } from './helpers';

const origin = new URL(BASE_URL).origin;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
const TEXTS = {
  'de-DE': { title: 'Sprache wählen', confirm: 'Weiter', close: 'Schließen', note: 'Sie können die Sprache später im Menü ändern.' },
  'en-GB': { title: 'Choose your language', confirm: 'Continue', close: 'Close', note: 'You can change the language later in the menu.' },
  'tr-TR': { title: 'Dil seçin', confirm: 'Devam et', close: 'Kapat', note: 'Dili daha sonra menüden değiştirebilirsiniz.' },
} as const;
type Locale = keyof typeof TEXTS;

const dialog = (page: Page) => page.locator('dialog.language-dialog');
const banner = (page: Page) => page.locator('#consent-banner');
const pathOf = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).hash;
const at = (path: string) => `${SITE_BASE}/${path}`;
const storedLanguage = (page: Page) => page.evaluate(() => localStorage.getItem('site-language'));

/** The root address stops its own loading and moves on, so only the start of the answer is awaited. */
async function openRoot(page: Page, target: string) {
  await page.goto('./', { waitUntil: 'commit' });
  await page.waitForURL((url) => url.pathname === at(target));
  await ready(page);
}

async function expectWindow(page: Page, locale: Locale) {
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toHaveAttribute('lang', locale);
  await expect(page.getByRole('dialog', { name: TEXTS[locale].title })).toBeVisible();
  await expect(dialog(page).locator('input:checked')).toHaveValue(locale);
}

/** The page script has decided: the wait mark is gone and no window came. */
async function expectNoWindow(page: Page) {
  await expect(page.locator('html')).not.toHaveAttribute('data-language-wait', /.*/);
  await expect(dialog(page)).toHaveCount(0);
}

async function settledMotion(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
}

// A first-time visitor whose browser speaks Turkish (playwright.config.ts): nothing stored yet.
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ context }) => {
  await blockVendors(context);
});

test.describe('the guess', () => {
  const visitor = async (browser: Browser, options: BrowserContextOptions, languages?: string[]) => {
    const context = await browser.newContext(options);
    await blockVendors(context);
    if (languages) await context.addInitScript((list) => Object.defineProperty(Navigator.prototype, 'languages', { get: () => list }), languages);
    return { context, page: await context.newPage() };
  };

  for (const [name, options, languages, expected] of [
    ['de-AT finds German', { locale: 'de-AT', timezoneId: 'Europe/Istanbul' }, undefined, 'de-DE'],
    ['de-CH finds German', { locale: 'de-CH', timezoneId: 'Europe/Zurich' }, undefined, 'de-DE'],
    ['en-US finds British English', { locale: 'en-US', timezoneId: 'Europe/Berlin' }, undefined, 'en-GB'],
    ['the first supported entry of the list wins', { locale: 'fr-FR', timezoneId: 'Europe/Berlin' }, ['fr-FR', 'tr', 'en-GB'], 'tr-TR'],
    ['the time zone decides when the list gives nothing', { locale: 'fr-FR', timezoneId: 'Europe/Istanbul' }, ['fr-FR'], 'tr-TR'],
    ['an English time zone', { locale: 'fr-FR', timezoneId: 'America/New_York' }, ['fr-FR', 'es'], 'en-GB'],
    ['German when nothing is known', { locale: 'fr-FR', timezoneId: 'Asia/Tokyo' }, ['fr-FR'], 'de-DE'],
  ] as [string, BrowserContextOptions, string[] | undefined, Locale][]) {
    test(name, async ({ browser }) => {
      const { context, page } = await visitor(browser, options, languages);
      await openRoot(page, 'de');
      await expectWindow(page, expected);
      await context.close();
    });
  }

  test('an earlier choice comes before the browser language', async ({ page }) => {
    await open(page, 'de/produkte');
    await expectWindow(page, 'tr-TR');
    await page.evaluate(() => localStorage.setItem('site-language', 'en-GB'));
    await open(page, 'de/produkte');
    await expectNoWindow(page);
    await openRoot(page, 'en-gb');
    await expectNoWindow(page);
  });

  test('a visitor from a sister site keeps the language of the link; another site does not count', async ({ page }) => {
    await page.goto('en-gb/products', { referer: 'https://atonota.com/' });
    expect(await page.evaluate(() => document.referrer)).toBe('https://atonota.com/');
    await expectNoWindow(page);
    await page.goto('en-gb/products', { referer: 'https://example.com/' });
    await expectWindow(page, 'tr-TR');
  });
});

test.describe('where the window opens', () => {
  test('the root address leads to the German home page with the guess selected and a clean address', async ({ page }) => {
    await openRoot(page, 'de');
    await expectWindow(page, 'tr-TR');
    expect(pathOf(page)).toBe(at('de'));
    const d = dialog(page);
    await expect(d.getByRole('radio')).toHaveCount(3);
    expect(await d.locator('.choice').allInnerTexts()).toEqual(['Deutsch', 'English', 'Türkçe']);
    expect(await d.locator('.choice [lang]').evaluateAll((els) => els.map((e) => e.getAttribute('lang')))).toEqual(['de-DE', 'en-GB', 'tr-TR']);
    await expect(d).toContainText('Bu siteyi hangi dilde okumak istersiniz?');
    await expect(d).toContainText(TEXTS['tr-TR'].note);
    // Nothing is stored before the visitor answers, and the page keeps its language.
    expect(await storedLanguage(page)).toBeNull();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de-DE');
  });

  test('the root address asks also when the guess is the page language', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'de-DE' });
    const page = await context.newPage();
    await openRoot(page, 'de');
    await expectWindow(page, 'de-DE');
    await context.close();
  });

  test('after a choice the root address goes to that language without a window; after closing to German', async ({ page }) => {
    await openRoot(page, 'de');
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await page.waitForURL((url) => url.pathname === at('tr'));
    await openRoot(page, 'tr');
    await expectNoWindow(page);
    await page.evaluate(() => localStorage.setItem('site-language', 'closed'));
    await openRoot(page, 'de');
    await expectNoWindow(page);
    expect(pathOf(page)).toBe(at('de'));
  });

  test('a direct inner page asks only when its language differs from the guess', async ({ page }) => {
    await open(page, 'tr/urunler');
    await expectNoWindow(page);
    expect(await storedLanguage(page)).toBeNull();
    await open(page, 'en-gb/products');
    await expectWindow(page, 'tr-TR');
  });

  test('moving inside the site never asks', async ({ page }) => {
    await open(page, 'tr');
    await expectNoWindow(page);
    // A link to a German page of the same site, without a language menu around it.
    await page.evaluate((href) => {
      const a = document.createElement('a');
      a.href = href;
      document.body.append(a);
      a.click();
    }, at('de/produkte'));
    await page.waitForURL((url) => url.pathname === at('de/produkte'));
    await expectNoWindow(page);
  });

  test('the language menu counts as a choice', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'tr/urunler');
    await banner(page).getByRole('button', { name: 'Tümünü reddet' }).click();
    await page.locator('.lang-btn').click();
    await page.locator('[data-language-links] a[hreflang="en-GB"]').click();
    await page.waitForURL((url) => url.pathname === at('en-gb/products'));
    expect(await storedLanguage(page)).toBe('en-GB');
    await open(page, 'en-gb/products');
    await expectNoWindow(page);
  });

  test('the 404 page has no window, and its language links count as a choice', async ({ page }) => {
    await page.goto('de/gibt-es-nicht');
    await ready(page);
    await expect(page.locator('template[data-language-choice]')).toHaveCount(0);
    await expect(dialog(page)).toHaveCount(0);
    for (const area of ['header', 'footer']) {
      await page.goto('de/gibt-es-nicht');
      await ready(page);
      await page.evaluate(() => localStorage.removeItem('site-language'));
      await expect(page.locator(`${area} [data-language-links] a[hreflang]`)).toHaveCount(3);
      await page.locator(`${area} [data-language-links] a[hreflang="tr-TR"]`).click();
      await page.waitForURL((url) => url.pathname === at('tr'));
      expect(await storedLanguage(page), area).toBe('tr-TR');
    }
  });
});

test.describe('the answer', () => {
  test('confirming leads to the same page in the other language', async ({ page }) => {
    await open(page, 'de/produkte');
    await dialog(page).getByRole('radio', { name: 'English' }).check();
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await page.waitForURL((url) => url.pathname === at('en-gb/products'));
    expect(await storedLanguage(page)).toBe('en-GB');
    await expectNoWindow(page);
  });

  test('the query and the section of the address go along to the other language', async ({ page }) => {
    await open(page, 'de/kontakt?intent=demo#mark');
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await page.waitForURL((url) => url.pathname === at('tr/iletisim'));
    expect(new URL(page.url()).search).toBe('?intent=demo');
    expect(new URL(page.url()).hash).toBe('#mark');
  });

  test('confirming the language of the page stays there', async ({ page }) => {
    await open(page, 'de/produkte');
    await dialog(page).getByRole('radio', { name: 'Deutsch' }).check();
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await expectNoWindow(page);
    expect(pathOf(page)).toBe(at('de/produkte'));
    expect(await storedLanguage(page)).toBe('de-DE');
  });

  for (const way of ['button', 'Escape'] as const) {
    test(`closing with ${way} keeps the language and the window stays closed`, async ({ page }) => {
      await open(page, 'de');
      await expectWindow(page, 'tr-TR');
      if (way === 'button') await dialog(page).getByRole('button', { name: 'Kapat' }).click();
      else await page.keyboard.press('Escape');
      await expectNoWindow(page);
      expect(pathOf(page)).toBe(at('de'));
      expect(await storedLanguage(page)).toBe('closed');
      await page.reload();
      await expectNoWindow(page);
      await open(page, 'en-gb/products');
      await expectNoWindow(page);
    });
  }

  test('returning from the back-forward cache leaves no window; menus and cookie settings take the mouse', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'de/produkte');
    await expectWindow(page, 'tr-TR');
    // Status 204 keeps the browser on this page, as if it came back from the cache.
    await page.route(`${origin}${at('en-gb/products')}`, (route) => route.fulfill({ status: 204 }));
    await dialog(page).getByRole('radio', { name: 'English' }).check();
    const left = page.waitForRequest(`${origin}${at('en-gb/products')}`);
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await left;
    expect(await storedLanguage(page)).toBe('en-GB');
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expectNoWindow(page);
    await expect(banner(page)).toBeVisible();
    await settledMotion(page);
    await banner(page).getByRole('button', { name: 'Alle ablehnen' }).click();
    await expect(banner(page)).toBeHidden();
    await page.locator('.lang-btn').click();
    await expect(page.locator('#dd-language')).toBeVisible();
    await page.locator('.lang-btn').click();
    await page.getByRole('link', { name: 'Cookie-Einstellungen' }).click();
    await expect(banner(page)).toBeVisible();
    await settledMotion(page);
    await banner(page).getByRole('button', { name: 'Alle akzeptieren' }).click();
    await expect(banner(page)).toBeHidden();
  });

  test('closing the window in a second tab keeps the language chosen in the first', async ({ page, context }) => {
    const second = await context.newPage();
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await open(second, 'de');
    await expectWindow(second, 'tr-TR');
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await page.waitForURL((url) => url.pathname === at('tr'));
    await dialog(second).getByRole('button', { name: 'Kapat' }).click();
    await expectNoWindow(second);
    expect(await storedLanguage(second)).toBe('tr-TR');
  });

  test('a click outside does not close the window', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await page.mouse.click(20, 20);
    await expect(dialog(page)).toBeVisible();
    expect(await storedLanguage(page)).toBeNull();
  });

  test('every page offers each language at an address that exists', async ({ page, request }) => {
    // The glossary has no Turkish version, so Turkish leads to the Turkish home page.
    for (const path of ['de', 'de/ressourcen/glossar', 'en-gb/products', 'tr/yasal/cerezler']) {
      const html = await (await request.get(path)).text();
      await page.setContent(html.match(/<template data-language-choice[\s\S]*?<\/template>/)![0].replace(/<\/?template[^>]*>/g, ''));
      const rows = await page.locator('dialog input').evaluateAll((els) => els.map((e) => [(e as HTMLInputElement).value, e.getAttribute('data-href')!]));
      expect(rows).toHaveLength(9);
      await expect(page.locator('dialog > div[data-nosnippet]:only-child')).toHaveCount(3);
      await expect(page.locator('dialog[data-nosnippet]')).toHaveCount(0);
      const targets = Object.fromEntries(rows.map(([value, href]) => [value, href]));
      if (path === 'de/ressourcen/glossar') expect(targets['tr-TR']).toBe(at('tr'));
      if (path === 'en-gb/products') expect(targets).toEqual({ 'de-DE': at('de/produkte'), 'en-GB': at('en-gb/products'), 'tr-TR': at('tr/urunler') });
      for (const [, href] of rows) expect((await request.get(`${origin}${href}`)).status(), `${path} -> ${href}`).toBe(200);
      const ids = await page.locator('[id]').evaluateAll((els) => els.map((e) => e.id));
      expect(new Set(ids).size, `${path}: unique ids`).toBe(ids.length);
    }
  });
});

test.describe('the cookie question waits', () => {
  /** Counts every frame in which the window and the banner are both on the screen, across page changes. */
  const watchOverlap = (page: Page) =>
    page.addInitScript(() => {
      const seen = (add: number) => sessionStorage.setItem('test-overlap', String(Number(sessionStorage.getItem('test-overlap')) + add));
      seen(0);
      const look = () => {
        const d = document.querySelector('dialog.language-dialog');
        const b = document.querySelector<HTMLElement>('#consent-banner');
        if (d && getComputedStyle(d).display !== 'none' && b && !b.hidden) seen(1);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });

  test('it comes after closing, never together with the window', async ({ page }) => {
    await watchOverlap(page);
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await expect(banner(page)).toBeHidden();
    await dialog(page).getByRole('button', { name: 'Kapat' }).click();
    await expect(banner(page)).toBeVisible();
    await expect(banner(page)).toContainText('Ihre Daten, Ihre Entscheidung');
    await settledMotion(page);
    expect(await page.evaluate(() => sessionStorage.getItem('test-overlap'))).toBe('0');
  });

  test('after confirming it comes on the next page in the chosen language; the back button still works', async ({ page }) => {
    await watchOverlap(page);
    await openRoot(page, 'de');
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await page.waitForURL((url) => url.pathname === at('tr'));
    await expect(banner(page).getByRole('button', { name: 'Tümünü reddet' })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('test-overlap'))).toBe('0');
    await page.goBack();
    await page.waitForURL((url) => url.pathname === at('de'));
    await expectNoWindow(page);
    await expect(banner(page).getByRole('button', { name: 'Alle ablehnen' })).toBeVisible();
  });

  test('a cookie decision made elsewhere meanwhile counts on this page and is published', async ({ page, context }) => {
    const hits = await blockVendors(context);
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await page.evaluate(() => {
      (window as any).events = [];
      document.addEventListener('consentchange', (e: any) => (window as any).events.push(e.detail));
      // As another tab would do.
      localStorage.setItem('corecore-consent', JSON.stringify({ v: 1, necessary: true, analytics: true, marketing: false, date: '2026-12-27T00:00:00.000Z' }));
    });
    expect(hits).toEqual([]);
    await dialog(page).getByRole('button', { name: 'Kapat' }).click();
    await expectNoWindow(page);
    await expect(banner(page)).toBeHidden();
    expect(await page.evaluate(() => (window as any).consent.state)).toMatchObject({ analytics: true, marketing: false });
    expect(await page.evaluate(() => (window as any).events)).toHaveLength(1);
    await expect.poll(() => hits.length).toBe(1);
  });

  test('no request leaves the site and no cookie is set before consent', async ({ page, context }) => {
    const out: string[] = [];
    context.on('request', (r) => {
      if (!r.url().startsWith(origin) && !r.url().startsWith('data:')) out.push(r.url());
    });
    await openRoot(page, 'de');
    await dialog(page).getByRole('button', { name: 'Devam et' }).click();
    await page.waitForURL((url) => url.pathname === at('tr'));
    await expect(banner(page)).toBeVisible();
    await open(page, 'en-gb/products');
    await expect(banner(page)).toBeVisible();
    expect(out).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('keyboard and touch', () => {
  test('focus starts on the guess, arrows move it, Tab stays inside, Enter confirms', async ({ page, browserName }) => {
    const keys = tabKeys(browserName);
    await open(page, 'de/produkte');
    const d = dialog(page);
    await expect(d.getByRole('radio', { name: 'Türkçe' })).toBeFocused();
    const seen = new Set<string>();
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press(keys.next);
      const focused = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        // WebKit stops on the window itself between its last and its first control.
        return el === document.body ? 'body' : el.matches('dialog.language-dialog') ? 'window' : el.closest('dialog.language-dialog') ? el.textContent!.trim() || (el as HTMLInputElement).value : 'outside';
      });
      expect(focused).not.toBe('outside');
      if (focused === 'body') continue;
      if (focused !== 'window') seen.add(focused);
      expect(await focusIndicatorProblem(page)).toBe('');
    }
    expect([...seen].sort()).toEqual(['Devam et', 'Kapat', 'tr-TR']);
    await d.getByRole('radio', { name: 'Türkçe' }).focus();
    await page.keyboard.press('ArrowUp');
    await expect(d.getByRole('radio', { name: 'English' })).toBeFocused();
    await expect(d.getByRole('radio', { name: 'English' })).toBeChecked();
    expect(await focusIndicatorProblem(page)).toBe('');
    // The mark follows every further arrow key, in both directions.
    for (const [key, name] of [['ArrowUp', 'Deutsch'], ['ArrowDown', 'English']] as const) {
      await page.keyboard.press(key);
      await expect(d.getByRole('radio', { name })).toBeFocused();
      expect(await focusIndicatorProblem(page), key).toBe('');
      expect(await d.locator('.choice').evaluateAll((els) => els.filter((e) => getComputedStyle(e).boxShadow !== 'none').length), key).toBe(1);
    }
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname === at('en-gb/products'));
  });

  test('the focus mark on the confirm button has 3:1 contrast in both themes', async ({ page, browserName }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await open(page, 'de');
      await expectWindow(page, 'tr-TR');
      await page.keyboard.press(tabKeys(browserName).next);
      const confirm = dialog(page).getByRole('button', { name: 'Devam et' });
      await expect(confirm).toBeFocused();
      expect(await focusIndicatorProblem(page)).toBe('');
      await settledMotion(page);
      const ratio = await confirm.evaluate((el) => {
        const lum = (rgb: string) => {
          const [r, g, b] = rgb.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
            const c = Number(v) / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const s = getComputedStyle(el);
        const mark = lum(s.boxShadow.match(/rgba?\([^)]*\)(?=[^,]*inset)/)![0]);
        const fill = lum(s.backgroundColor);
        return (Math.max(mark, fill) + 0.05) / (Math.min(mark, fill) + 0.05);
      });
      expect(ratio, colorScheme).toBeGreaterThanOrEqual(3);
    }
  });

  test('after closing with the cookie question open, Tab starts at the top of the page', async ({ page, browserName }) => {
    const keys = tabKeys(browserName);
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await page.keyboard.press('Escape');
    await expect(banner(page)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await page.keyboard.press(keys.next);
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press(keys.next);
    await expect(page.locator('[data-consent-skip]')).toBeFocused();
    expect(await focusIndicatorProblem(page)).toBe('');
  });

  test('no focus mark before the Tab key; the selected language is visible without it', async ({ page }) => {
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    const look = (value: string) =>
      dialog(page).locator(`.choice:has(input[value="${value}"])`).evaluate((el) => {
        const s = getComputedStyle(el);
        const i = getComputedStyle(el.querySelector('input')!);
        return { shadow: s.boxShadow, outline: i.outlineStyle, row: s.backgroundColor, box: i.backgroundColor };
      });
    const [on, off] = [await look('tr-TR'), await look('de-DE')];
    expect(on.shadow).toBe('none');
    expect(on.outline).toBe('none');
    expect(on.row).not.toBe(off.row);
    expect(on.box).not.toBe(off.box);
  });

  test('@touch tap a language and confirm; every target is large enough', async ({ page }) => {
    await open(page, 'de/produkte');
    const d = dialog(page);
    await expectWindow(page, 'tr-TR');
    await settledMotion(page);
    const hit = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hit')));
    expect(hit).toBeGreaterThanOrEqual(44);
    for (const target of await d.locator('.choice, button').all()) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(hit - 0.5);
    await d.locator('.choice', { hasText: 'English' }).tap();
    await expect(d.getByRole('radio', { name: 'English' })).toBeChecked();
    await d.getByRole('button', { name: 'Devam et' }).tap();
    await page.waitForURL((url) => url.pathname === at('en-gb/products'));
    await expect(banner(page).getByRole('button', { name: 'Reject all' })).toBeVisible();
  });

  test('@touch closing shows the cookie question on the same page', async ({ page }) => {
    await openRoot(page, 'de');
    await dialog(page).getByRole('button', { name: 'Kapat' }).tap();
    await expect(banner(page)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
  });
});

test('without JavaScript the root address leads to German; the page has no window and keeps its language links', async ({ browser, request }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./', { waitUntil: 'commit' });
  await page.waitForURL((url) => url.pathname === at('de'));
  await expect(page.locator('h1')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(banner(page)).toBeHidden();
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  for (const code of ['de-DE', 'en-GB', 'tr-TR', 'x-default']) await expect(page.locator(`link[rel="alternate"][hreflang="${code}"]`)).toHaveCount(1);
  await context.close();
  // The redirect without a script stays in the root page, after the script that follows an earlier choice.
  const root = await (await request.get('./')).text();
  expect(root.indexOf('location.replace')).toBeGreaterThan(0);
  expect(root.indexOf('location.replace')).toBeLessThan(root.indexOf('http-equiv="refresh"'));
  expect(root).toContain('data-language-wait');
  expect(root).not.toContain('<template data-language-choice');
});

test('links to a sister site lead to the same language and keep the referrer', async ({ request }) => {
  for (const [path, prefix] of [['de', 'de'], ['en-gb', 'en-gb'], ['tr', 'tr'], ['de/unternehmen', 'de'], ['en-gb/company/investors', 'en-gb'], ['tr/sirket/kurumsal-yonetim', 'tr']]) {
    const html = await (await request.get(path)).text();
    const links = [...html.matchAll(/<a\b[^>]*href="(https:\/\/(?:atonota\.com|corecore\.app|corecore\.dev|idpass\.dev)[^"]*)"[^>]*>/g)];
    expect(links.length, path).toBeGreaterThan(0);
    for (const [tag, href] of links) {
      // The home page of that language, or a page below it.
      expect(`${new URL(href).pathname}/`, `${path}: ${href}`).toMatch(new RegExp(`^/${prefix}/`));
      expect(tag).not.toContain('noreferrer');
    }
  }
});

test.describe('layout', () => {
  // 767 to 769 px: both sides of the point where the page gutter, and with it the window's padding, grows.
  for (const [width, height, scale] of [
    [320, 568, 100], [360, 640, 100], [375, 667, 100], [390, 844, 100], [568, 320, 100], [767, 1024, 100], [768, 1024, 100], [769, 1024, 100], [1366, 900, 100],
    [320, 568, 200], [568, 320, 200],
  ] as const) {
    test(`at ${width} x ${height} and ${scale} % text the window fits or scrolls inside itself`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      if (scale !== 100) {
        await page.addInitScript((s) => {
          document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('font-size', `${s}%`));
        }, scale);
      }
      for (const [path, locale] of [['de', 'tr-TR'], ['en-gb', 'tr-TR']] as const) {
        await open(page, path);
        await expectWindow(page, locale);
        await settledMotion(page);
        const d = dialog(page);
        const box = (await d.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
        expect(await d.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
        expect(await smallText(page)).toEqual([]);
        // A language name stays on one line, also with large text.
        const broken = await d.locator('.choice span').evaluateAll((els) =>
          els.filter((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
          }).map((el) => el.textContent),
        );
        expect(broken).toEqual([]);
        // The last line and both buttons can be brought into the view.
        for (const part of [d.getByRole('button', { name: 'Devam et' }), d.getByRole('button', { name: 'Kapat' }), d.getByText(TEXTS[locale].note)]) {
          await part.scrollIntoViewIfNeeded();
          await expect(part).toBeInViewport({ ratio: 0.99 });
        }
      }
    });
  }

  test('every language of the window fits at 320 px', async ({ browser }) => {
    for (const locale of Object.keys(TEXTS) as Locale[]) {
      const context = await browser.newContext({ locale, viewport: { width: 320, height: 568 } });
      const page = await context.newPage();
      await openRoot(page, 'de');
      await expectWindow(page, locale);
      const d = dialog(page);
      for (const name of [TEXTS[locale].confirm, TEXTS[locale].close]) await expect(d.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
      expect(await d.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      await context.close();
    }
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe finds nothing in the ${scheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, 'de');
      await expectWindow(page, 'tr-TR');
      await settledMotion(page);
      const result = await new AxeBuilder({ page }).include('dialog.language-dialog').withTags(TAGS).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    });
  }

  test('forced colours: the window has an edge and the focused control is marked', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright emulates forced colours in Chromium only');
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    expect(await dialog(page).evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe('solid');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid');
  });
});

test.describe('motion', () => {
  /** Records the transitions the window starts, with the state it is moving to. */
  const record = (page: Page) =>
    page.addInitScript(() => {
      (window as any).runs = [];
      document.addEventListener('transitionrun', (e) => {
        const el = e.target as HTMLDialogElement;
        if (!el.matches?.('dialog.language-dialog') || (e as TransitionEvent).pseudoElement) return;
        // Read from the styles: on a slow machine the transition itself can be over before this event arrives.
        const s = getComputedStyle(el);
        const list = (value: string) => value.split(/,\s*(?![^(]*\))/);
        const i = list(s.transitionProperty).indexOf((e as TransitionEvent).propertyName);
        const at = (values: string[]) => values[i % values.length];
        const duration = at(list(s.transitionDuration));
        (window as any).runs.push({ to: el.open ? 'open' : 'closed', property: (e as TransitionEvent).propertyName, duration: parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000), easing: at(list(s.transitionTimingFunction)) });
      });
    });

  test('the window moves in and out with the shared curve and a positive duration', async ({ page }) => {
    await record(page);
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await settledMotion(page);
    // Closing is read in the same step as the click: the window leaves the page when its motion ends.
    const closing = await dialog(page).evaluate((el) => {
      el.querySelector<HTMLElement>('[data-language-close]')!.click();
      return el.getAnimations().map((a) => ({ to: 'closed', property: (a as CSSTransition).transitionProperty, duration: Number(a.effect!.getTiming().duration), easing: a.effect!.getTiming().easing }));
    });
    await expect(dialog(page)).toHaveCount(0);
    const opening: typeof closing = await page.evaluate(() => (window as any).runs.filter((r: any) => r.to === 'open'));
    const runs = [...opening, ...closing];
    for (const to of ['open', 'closed']) {
      const mine = runs.filter((r) => r.to === to);
      expect(mine.map((r) => r.property), to).toEqual(expect.arrayContaining(['opacity', 'transform']));
      for (const r of mine) {
        expect(r.duration, `${to} ${r.property}`).toBe(240);
        expect(r.easing.replace(/\s+/g, ''), `${to} ${r.property}`).toBe(EASE.replace(/\s+/g, ''));
      }
    }
  });

  test('the shared scrim covers the page with the window and fades out with it', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    await settledMotion(page);
    const scrim = page.locator('[data-scrim]');
    expect(await scrim.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    // Above the header, below the window.
    const [z, header] = await scrim.evaluate((el) => [el, document.querySelector('.site-header')!].map((e) => Number(getComputedStyle(e).zIndex) || 0));
    expect(z).toBeGreaterThan(header);
    const fade = await scrim.evaluate((el) => {
      document.querySelector<HTMLElement>('.language-dialog [data-language-close]')!.click();
      return el.getAnimations().filter((a) => (a as CSSTransition).transitionProperty === 'opacity').map((a) => a.effect!.getTiming()).map((t) => ({ duration: t.duration, easing: t.easing.replace(/\s+/g, '') }));
    });
    expect(fade).toEqual([{ duration: 240, easing: EASE.replace(/\s+/g, '') }]);
    await expect(dialog(page)).toHaveCount(0);
    await settledMotion(page);
    expect(await scrim.evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden');
  });

  test('reduced motion: nothing travels', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await record(page);
    await open(page, 'de');
    await expectWindow(page, 'tr-TR');
    const style = await dialog(page).evaluate((el) => [getComputedStyle(el).transitionProperty, getComputedStyle(el).transitionDuration]);
    expect(style[0]).not.toMatch(/\ball\b/);
    for (const d of style[1].split(',')) expect(parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000)).toBeLessThanOrEqual(1);
    await dialog(page).getByRole('button', { name: 'Kapat' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(banner(page)).toBeVisible();
    expect(await page.evaluate(() => (window as any).runs.filter((r: any) => r.property === 'transform'))).toEqual([]);
  });
});

// The language entry is a third stored entry. The approved sentence must stand in both legal texts.
const STORED = {
  'de-DE': 'Ihr Browser speichert außerdem Ihre Sprachwahl oder dass Sie das Sprachfenster geschlossen haben (Eintrag site-language). Dieser Eintrag bleibt auf Ihrem Gerät, bis Sie ihn löschen.',
  'en-GB': 'Your browser also stores your language choice, or that you closed the language window (entry site-language). This entry stays on your device until you delete it.',
  'tr-TR': 'Tarayıcınız dil seçiminizi de saklar. Pencereyi kapattıysanız bunu saklar. Kaydın adı site-language olur. Siz silene kadar bu kayıt cihazınızda kalır.',
} as const;
const NECESSARY = {
  'de-DE': 'Speichert nur Ihre Design-, Sprach- und Einwilligungswahl auf diesem Gerät.',
  'en-GB': 'Stores only your theme, language and consent choice on this device.',
  'tr-TR': 'Yalnız tema, dil ve onay seçiminizi bu cihazda saklar.',
} as const;
test('privacy notice and cookie policy describe the language entry in every language', async ({ page }) => {
  for (const [locale, sentence] of Object.entries(STORED)) {
    for (const path of ({ 'de-DE': ['de/rechtliches/datenschutz', 'de/rechtliches/cookies'], 'en-GB': ['en-gb/legal/privacy', 'en-gb/legal/cookies'], 'tr-TR': ['tr/yasal/gizlilik', 'tr/yasal/cerezler'] })[locale]!) {
      await page.goto(path);
      const text = (await page.locator('main').innerText()).replace(/[\u00ad\u2060\u200b„“”]/g, '').replace(/\s+/g, ' ');
      expect(text, path).toContain(sentence);
      expect(text, path).not.toMatch(/(zwei|beiden?) (Einträge|Einstellungen)|(two|both) (entries|settings)|\biki (kayıt|kaydı|ayar)/i);
      // The consent banner names the entry as well.
      const banner = (await page.evaluate(() => document.body.textContent ?? '')).replace(/[\u00ad\u2060\u200b]/g, '').replace(/\s+/g, ' ');
      expect(banner, path).toContain(NECESSARY[locale as keyof typeof NECESSARY]);
    }
  }
});
