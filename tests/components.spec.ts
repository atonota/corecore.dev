// Round 4 components: the select-only combobox, tabs, filter chips, listing grids, comparison
// table, sitemap groups, legal clean-up, the AtonotA investor story and the new colour.
import { expect, test } from '@playwright/test';
import { focusIndicatorProblem, open, tabKeys } from './helpers';
import { FORM_ON, NEEDS_FORM } from './form-state';
import { company } from '../src/site.config.mjs';

let KEYS = tabKeys('chromium');
test.beforeEach(({ browserName }) => {
  KEYS = tabKeys(browserName);
});

test.describe('select-only combobox (WAI-ARIA APG)', () => {
  test('replaces the radio group, keeps name and value in the radios, follows the keyboard pattern', { tag: '@form' }, async ({ page }) => {
    test.skip(!FORM_ON, NEEDS_FORM);
    await open(page, 'en-gb/contact');
    const combo = page.getByRole('combobox', { name: /What is it about/ });
    await expect(combo).toBeVisible();
    await expect(page.locator('[data-field-box="intent"] .choices')).toBeHidden();
    await expect(combo).toHaveAttribute('aria-expanded', 'false');
    await expect(combo).toHaveAttribute('aria-haspopup', 'listbox');
    await expect(combo).toContainText('General question');
    expect(await page.locator('select').count()).toBe(0);

    await combo.focus();
    await page.keyboard.press('ArrowDown');
    await expect(combo).toHaveAttribute('aria-expanded', 'true');
    const listbox = page.getByRole('listbox');
    await expect(listbox).toBeVisible();
    // The current value is active when the list opens.
    const activeText = async () => page.evaluate(() => document.getElementById(document.activeElement!.getAttribute('aria-activedescendant')!)!.textContent!.trim());
    expect(await activeText()).toBe('General question');
    await page.keyboard.press('Home');
    expect(await activeText()).toBe('Sales');
    await page.keyboard.press('End');
    expect(await activeText()).toBe('General question');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    expect(await activeText()).toBe('Demonstration');
    await page.keyboard.press('Enter');
    await expect(combo).toHaveAttribute('aria-expanded', 'false');
    await expect(combo).toBeFocused();
    await expect(combo).toContainText('Demonstration');
    await expect(page.locator('input[data-field="intent"][value="demo"]')).toBeChecked();
    // Fields follow the chosen intent.
    await expect(page.locator('[data-field-box="preferred_time"]')).toBeVisible();

    // Escape closes without changing the value; focus stays on the combobox.
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(combo).toHaveAttribute('aria-expanded', 'false');
    await expect(combo).toBeFocused();
    await expect(page.locator('input[data-field="intent"][value="demo"]')).toBeChecked();

    // Type-ahead opens the list on the matching option.
    await page.keyboard.press('p');
    await expect(combo).toHaveAttribute('aria-expanded', 'true');
    expect(await activeText()).toBe('Partnership');
    await page.keyboard.press('Enter');
    await expect(page.locator('input[data-field="intent"][value="partnership"]')).toBeChecked();
    await expect(page.locator('[data-field-box="partner_type"] [role="combobox"]')).toBeVisible();

    // Pointer: click opens, clicking an option chooses it and returns focus.
    await combo.click();
    await page.getByRole('option', { name: 'Press and media' }).click();
    await expect(combo).toContainText('Press and media');
    await expect(combo).toBeFocused();
    await expect(page.locator('[data-field-box="publication"]')).toBeVisible();
  });

  test('an empty required combobox is reported, marked invalid and focused from the summary', { tag: '@form' }, async ({ page }) => {
    test.skip(!FORM_ON, NEEDS_FORM);
    await open(page, 'de/kontakt?intent=partnership');
    await page.getByRole('button', { name: /Anfrage senden|senden/ }).click();
    const partner = page.locator('#form-contact-partner_type-combo');
    await expect(partner).toHaveAttribute('aria-invalid', 'true');
    await page.locator('.form-errors a[href="#form-contact-partner_type-combo"]').click();
    await expect(partner).toBeFocused();
  });

  // The speak-up page is a sample record and is not built (owner's decision, 26 December 2026).
  test('the support topics are a combobox too; the open panel shows only a bottom bar', { tag: '@form' }, async ({ page }) => {
    test.skip(!FORM_ON, NEEDS_FORM);
    for (const path of ['de/support']) {
      await open(page, path);
      const combo = page.locator('form [role="combobox"]').first();
      await expect(combo).toBeVisible();
      await combo.focus();
      await page.keyboard.press(KEYS.next);
      await page.keyboard.press(KEYS.prev);
      expect(await focusIndicatorProblem(page)).toBe('');
      await page.keyboard.press('ArrowDown');
      const active = page.locator('.combo-option.is-active');
      await expect(active).toHaveCount(1);
      const outline = await active.evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineWidth]);
      expect(outline[0] === 'none' || parseFloat(outline[1]) === 0, outline.join(' ')).toBe(true);
    }
  });

  test('without JavaScript the radio buttons work and no combobox is shown', { tag: '@form' }, async ({ browser }) => {
    test.skip(!FORM_ON, NEEDS_FORM);
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await open(page, 'en-gb/contact');
    await expect(page.locator('[data-combo]').first()).toBeHidden();
    await expect(page.locator('input[data-field="intent"]').first()).toBeVisible();
    await page.locator('label.choice:has(input[value="sales"])').click();
    await expect(page.locator('input[data-field="intent"][value="sales"]')).toBeChecked();
    await context.close();
  });
});

test.describe('tabs', () => {
  test('arrow keys, Home and End move between tabs; only the selected panel shows', async ({ page }) => {
    await open(page, 'de/plattform');
    const tabs = page.locator('#how [role="tab"]');
    await expect(tabs).toHaveCount(4);
    await tabs.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#how [role="tabpanel"]:visible')).toHaveCount(1);
    await page.keyboard.press('End');
    await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(tabs.nth(0)).toBeFocused();
    const panel = page.locator('#how [role="tabpanel"]:visible');
    await expect(panel).toHaveAttribute('aria-labelledby', (await tabs.nth(0).getAttribute('id'))!);
  });

  test('without JavaScript every panel is shown under its heading', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await open(page, 'en-gb/platform');
    await expect(page.locator('#how [role="tablist"]')).toBeHidden();
    await expect(page.locator('#how .tab-panel:visible')).toHaveCount(4);
    await context.close();
  });
});

test('resource filter chips work without JavaScript; a featured guide leads the list', async ({ browser }) => {
  for (const js of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled: js });
    const page = await context.newPage();
    await open(page, 'en-gb/resources');
    await expect(page.locator('.featured')).toHaveCount(1);
    const groups = page.locator('#list .collection-group');
    const all = await groups.count();
    expect(all).toBeGreaterThan(1);
    await page.locator('.chip-choice', { hasText: 'Articles' }).click();
    await expect(page.locator('#list .collection-group:visible')).toHaveCount(1);
    await expect(page.locator('#list .collection-group:visible')).toHaveAttribute('data-kind', 'article');
    await page.locator('.chip-choice', { hasText: 'All' }).click();
    await expect(page.locator('#list .collection-group:visible')).toHaveCount(all);
    await context.close();
  }
});

test('listing grids show 1, 2 and 3 columns on phone, tablet and desktop', async ({ page }) => {
  for (const path of ['de/produkte', 'en-gb/use-cases', 'tr/cozumler']) {
    for (const [width, cols] of [[390, 1], [768, 2], [1366, 3]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, path);
      const grid = page.locator('.grid-3').first();
      const columns = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns, `${path} at ${width}`).toBe(cols);
    }
  }
});

test('page characters: story metric, solution outcome, news timeline, open roles, status board, certificates', async ({ page }) => {
  await open(page, 'de/anwendungsbeispiele');
  await expect(page.locator('.story-metric-value').first()).toBeVisible();
  await open(page, 'de/loesungen');
  await expect(page.locator('.tile-outcome').first()).toBeVisible();
  await open(page, 'en-gb/news');
  await expect(page.locator('.featured-news')).toHaveCount(1);
  expect(await page.locator('.news-timeline > li').count()).toBeGreaterThan(1);
  await open(page, 'en-gb/company/careers');
  await expect(page.locator('.roles-none')).toBeVisible();
  await open(page, 'tr/guven-merkezi');
  expect(await page.locator('.status-row').count()).toBeGreaterThan(3);
});

test('rich sections render with their own structure: icon list, bento, quote, pull quote, CTA band', async ({ page }) => {
  // The audience list moved from the home page to the page "solutions" on 27 December 2026.
  await open(page, 'de/loesungen');
  expect(await page.locator('#audience .icon-list > li .icon-badge').count()).toBeGreaterThan(2);
  await open(page, 'de');
  expect(await page.locator('.bento > .bento-tile').count()).toBeGreaterThan(2);
  // The home page states a principle as a pull quote; it names no invented person.
  await expect(page.locator('.pull-quote blockquote')).not.toBeEmpty();
  await expect(page.locator('.pull-quote figcaption')).not.toBeEmpty();
  // The call to action is a photo band: a photo under a dark layer with light text.
  const band = page.locator('main [data-photo-band]').last();
  await expect(band.locator('.photo-band-media img')).toHaveCount(1);
  expect(await band.locator('h2').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 255, 255)');
  await open(page, 'en-gb/company/investors');
  await expect(page.locator('.pull-quote blockquote')).not.toBeEmpty();
  // Quote sections keep a heading for the outline, hidden visually.
  expect(await page.locator('.section-quote h2, .section-pullquote h2').count()).toBeGreaterThan(0);
});

test('the comparison table names every icon in words', async ({ page }) => {
  await open(page, 'en-gb/products');
  const table = page.locator('table.compare');
  await expect(table).toBeVisible();
  await expect(table.locator('caption')).not.toBeEmpty();
  const icons = await table.locator('td .icon').count();
  const words = await table.locator('td .sr-only').count();
  expect(icons).toBeGreaterThan(0);
  expect(words).toBe(icons);
});

test('the sitemap has described groups with counts, jump links and several columns on wide screens', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de/sitemap');
  const groups = page.locator('.sitemap-group');
  expect(await groups.count()).toBe(5);
  for (const g of await groups.all()) {
    await expect(g.locator('h2')).not.toBeEmpty();
    await expect(g.locator('.sitemap-count')).toHaveText(/\d+ Seiten?/);
    await expect(g.locator('.sitemap-text')).not.toBeEmpty();
  }
  const lefts = new Set(await groups.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left))));
  expect(lefts.size).toBe(3);
  for (const href of await page.locator('.sitemap-jump a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))) {
    await expect(page.locator(href!)).toHaveCount(1);
  }
  await expect(page.locator('.sitemap-total')).toHaveText(/\d+ Seiten auf dieser Website/);
});

// The legal notice shows the real company data the owner gave on 26 December 2026: name, address,
// tax office and tax number. Register entry and representatives are not given, so no line shows them
// and no placeholder stands in for them.
test('legal pages: real company data, no register or representative lines; privacy links to the cookie policy', async ({ page }) => {
  for (const [imprint, privacy, cookies] of [
    ['de/impressum', 'de/rechtliches/datenschutz', '/de/rechtliches/cookies'],
    ['en-gb/legal-notice', 'en-gb/legal/privacy', '/en-gb/legal/cookies'],
    ['tr/kunye', 'tr/yasal/gizlilik', '/tr/yasal/cerezler'],
  ]) {
    await open(page, imprint);
    const text = await page.locator('main').innerText();
    for (const fact of [company.legal_company_name, 'Başakşehir', company.tax_office, company.tax_number]) expect(text, `${imprint}: ${fact}`).toContain(fact);
    expect(text).not.toMatch(/Muster|example\.com|Platzhalter|placeholder|yer tutucu/i);
    expect(text).not.toMatch(/Vertreten durch|Represented by|Şirketi temsil eden|HRB|Handelsregister|MERSİS|DE123456789/);
    await open(page, privacy);
    await expect(page.locator(`main a[href="${cookies}"]`).first()).toBeVisible();
  }
});

// The cookie policy describes what the site really does. Owner's decision, 26 December 2026: GA4, Yandex
// Metrica and Microsoft Clarity through Google Tag Manager, only after analytics consent. The policy lists
// their real cookies and no vendor the site does not use.
const MEASUREMENT_COOKIES = ['_ga', '_ga_', '_ym_uid', '_ym_d', '_ym_isad', '_ym_visorc', '_clck', '_clsk'];
test('the cookie policy lists the real entries and cookies and no unused vendor, in all three languages', async ({ page }) => {
  for (const path of ['de/rechtliches/cookies', 'en-gb/legal/cookies', 'tr/yasal/cerezler']) {
    await open(page, path);
    const text = await page.locator('main').innerText();
    for (const key of ['corecore-consent', 'corecore-theme', 'KVKK', 'Google Analytics', 'Yandex Metrica', 'Microsoft Clarity', 'Google Tag Manager']) expect(text, `${path}: ${key}`).toContain(key);
    const cells = await page.locator('main table tbody tr').evaluateAll((rows) => rows.map((r) => (r.querySelector('th, td')?.textContent || '').trim()));
    for (const name of MEASUREMENT_COOKIES) expect(cells.some((c) => c.startsWith(name)), `${path}: row ${name}`).toBe(true);
    for (const vendor of ['Criteo', 'AdRoll', 'Taboola', 'Meta', 'Facebook', 'Hotjar']) expect(text, `${path}: ${vendor}`).not.toContain(vendor);
    expect(text).not.toMatch(/_fbp|_gcl_au|_uetsid|IDE\b/);
  }
});

test('investor relations tell the AtonotA story and link to atonota.com in every language', async ({ page }) => {
  for (const path of ['de/unternehmen/investor-relations', 'en-gb/company/investors', 'tr/sirket/yatirimci-iliskileri']) {
    await open(page, path);
    await expect(page.locator('main')).toContainText('AtonotA');
    expect(await page.locator('main a[href^="https://atonota.com"]').count(), path).toBeGreaterThan(0);
  }
});

test('the primary colour is the turquoise green with dark ink, links use the darker shade', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, 'de');
  const btn = page.locator('.btn-primary').first();
  expect(await btn.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(29, 185, 146)');
  expect(await btn.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(11, 21, 18)');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim())).toBe('#0b7258');
});
