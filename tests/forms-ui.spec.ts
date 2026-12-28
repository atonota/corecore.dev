// Branded check box and radio, one shape and spacing scale for controls and cards, job titles with
// levels, the level filter and the redirect pages for renamed job addresses.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { focusIndicatorProblem, open, tabKeys } from './helpers';
import { FORM_ON, NEEDS_FORM } from './form-state';
import { RECORDS } from './site';

let KEYS = tabKeys('chromium');
test.beforeEach(({ browserName }) => {
  KEYS = tabKeys(browserName);
});

const box = (el: Element, sel: string) => {
  const input = el.querySelector(sel) as HTMLElement;
  const s = getComputedStyle(input);
  const label = el.querySelector('span') as HTMLElement;
  const ir = input.getBoundingClientRect();
  const lr = label.getBoundingClientRect();
  const lh = parseFloat(getComputedStyle(label).lineHeight);
  return {
    appearance: s.appearance,
    width: ir.width,
    radius: s.borderTopLeftRadius,
    background: s.backgroundColor,
    gap: lr.left - ir.right,
    // Distance between the box centre and the centre of the label's first line.
    offset: Math.abs(ir.top + ir.height / 2 - (lr.top + lh / 2)),
    after: getComputedStyle(input, '::after').transform,
    labelHeight: el.getBoundingClientRect().height,
  };
};

test('the consent check box is a branded box: size, radius, drawn mark, clear gap, first-line alignment', { tag: '@form' }, async ({ page }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, 'de/kontakt');
    const label = page.locator('[data-field-box="privacy"] label.choice');
    const before = await label.evaluate(box, 'input[type="checkbox"]');
    expect(before.appearance).toBe('none');
    expect(Math.round(before.width)).toBe(22);
    expect(before.radius).toBe('6px');
    expect(before.gap).toBeGreaterThanOrEqual(11.5);
    expect(before.offset).toBeLessThanOrEqual(1.5);
    expect(before.labelHeight).toBeGreaterThanOrEqual(44);
    // Unchecked: the mark is scaled to zero.
    expect(before.after).toMatch(/matrix\(0, 0, (-)?0, 0/);
    await label.click();
    await expect(page.locator('#form-contact-privacy')).toBeChecked();
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
    const after = await label.evaluate(box, 'input[type="checkbox"]');
    expect(after.background).not.toBe(before.background);
    expect(after.after).not.toMatch(/matrix\(0, 0/);
    // The privacy link keeps clear space below the label and lines up with the label text.
    const link = page.locator('[data-field-box="privacy"] .hint a');
    const lb = (await label.boundingBox())!;
    const kb = (await link.boundingBox())!;
    expect(kb.y - (lb.y + lb.height)).toBeGreaterThanOrEqual(8);
    const text = (await label.locator('span').first().boundingBox())!;
    expect(Math.abs(kb.x - text.x)).toBeLessThanOrEqual(2);
    const result = await new AxeBuilder({ page }).include('[data-field-box="privacy"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(result.violations.map((v) => v.id), scheme).toEqual([]);
  }
});

test('check box states: hover, invalid, keyboard focus as a bar under the label, disabled in the consent settings', { tag: '@form' }, async ({ page }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  await open(page, 'en-gb/contact');
  const label = page.locator('[data-field-box="privacy"] label.choice');
  const input = page.locator('#form-contact-privacy');
  const rest = await input.evaluate((el) => getComputedStyle(el).borderColor);
  await label.hover();
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
  expect(await input.evaluate((el) => getComputedStyle(el).borderColor)).not.toBe(rest);
  await page.mouse.move(0, 0);
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined))));
  expect(await input.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(await page.evaluate(() => {
    const p = document.createElement('p');
    p.style.color = 'var(--c-danger)';
    document.body.appendChild(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  }));
  await input.focus();
  await page.keyboard.press(KEYS.prev);
  await page.keyboard.press(KEYS.next);
  await expect(input).toBeFocused();
  expect(await focusIndicatorProblem(page)).toBe('');
  expect(await input.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');

  await page.evaluate(() => (window as any).consent.open());
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const necessary = page.locator('#consent-banner input[data-category="necessary"]');
  await expect(necessary).toBeDisabled();
  expect(await necessary.evaluate((el) => getComputedStyle(el).cursor)).toBe('not-allowed');
});

test('without JavaScript the branded check box and radio buttons still work', { tag: '@form' }, async ({ browser }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await open(page, 'de/kontakt');
  await page.locator('[data-field-box="privacy"] label.choice').click();
  await expect(page.locator('#form-contact-privacy')).toBeChecked();
  const radio = page.locator('label.choice:has(input[value="media"])');
  const r = await radio.evaluate(box, 'input[type="radio"]');
  expect(r.appearance).toBe('none');
  expect(r.radius).not.toBe('6px');
  await radio.click();
  await expect(page.locator('input[data-field="intent"][value="media"]')).toBeChecked();
  await context.close();
});

test('one shape and clear-space scale: controls share a radius, cards share radius and padding', { tag: '@form' }, async ({ page }) => {
  const radius = async (sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  const padding = async (sel: string) => page.locator(sel).first().evaluate((el) => `${getComputedStyle(el).paddingTop} ${getComputedStyle(el).paddingLeft}`);
  if (FORM_ON) {
    await open(page, 'en-gb/contact');
    const control = await radius('#form-contact-name');
    expect(await radius('#form-contact-message')).toBe(control);
    expect(await radius('#form-contact-intent-combo')).toBe(control);
    expect(await radius('[data-field-box="privacy"] input')).toBe(control);
  }
  await open(page, 'en-gb');
  const card = await radius('.card');
  for (const sel of ['.story-card', '.bento-tile', '.tile', '.quote figure, .quote-hero, .card']) expect(await radius(sel), sel).toBe(card);
  const pad = await padding('.bento-copy');
  expect(await padding('.story-copy')).toBe(pad);
  await open(page, 'en-gb/sitemap');
  expect(await radius('.sitemap-group')).toBe(card);
  expect(await padding('.sitemap-group')).toBe(pad);
});

test('job titles name level and stack; with no open role the careers page says so, with and without JavaScript', async ({ browser }) => {
  const jobs = RECORDS.jobs;
  for (const r of jobs) {
    expect(['junior', 'mid', 'senior', 'lead'], r.id).toContain(r.level);
    // Product and vendor names never appear anywhere (white label): scripts/white-label.mjs checks every title.
  }
  const levels = new Set(jobs.map((r: any) => r.level));
  for (const l of ['junior', 'mid', 'senior']) expect(levels.has(l)).toBe(true);
  expect(jobs.some((r: any) => /Full-stack/i.test(r.translations['en-GB'].title))).toBe(true);
  const titles = jobs.map((r: any) => r.translations['tr-TR'].title);
  expect(titles).toContain('Kıdemli Python Backend Geliştirici');

  // No approved open position (owner's decision, 26 December 2026): every job record is a draft, and
  // the careers page says so with and without JavaScript instead of showing an empty table.
  for (const r of jobs) for (const l of ['de-DE', 'en-GB', 'tr-TR']) expect(r.translations[l].status, `${r.id} ${l}`).toBe('draft');
  for (const js of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled: js });
    const page = await context.newPage();
    await open(page, 'en-gb/company/careers');
    await expect(page.locator('table.roles')).toHaveCount(0);
    await expect(page.locator('.roles-none')).toHaveText('There is no open position at the moment. We publish new positions on this page.');
    await context.close();
  }
});

test('old job addresses lead to the new ones with a canonical link and noindex', async ({ request }) => {
  // Only published job ads have pages (and old addresses); today every job record is a draft.
  for (const r of RECORDS.jobs.filter((x: any) => x.old_slugs && x.translations['en-GB'].status === 'published')) {
    for (const [locale, prefix, folder] of [['de-DE', 'de', 'unternehmen/karriere'], ['en-GB', 'en-gb', 'company/careers'], ['tr-TR', 'tr', 'sirket/kariyer']] as const) {
      const old = r.old_slugs[locale];
      const next = r.translations[locale].slug;
      if (!old || old === next) continue;
      const res = await request.get(`${prefix}/${folder}/${old}`);
      expect(res.status(), `${prefix}/${folder}/${old}`).toBe(200);
      const html = await res.text();
      expect(html).toContain(`http-equiv="refresh" content="0; url=/${prefix}/${folder}/${next}"`);
      expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*/${prefix}/${folder}/${next}"`));
      expect(html).toMatch(/<meta name="robots" content="noindex/);
    }
  }
});

// The fourth stage is called "Scale" in all three languages (owner's decision, 26 December 2026).
// The renamed platform page keeps its old German and Turkish addresses as redirect pages.
test('old platform page addresses lead to the new ones with a canonical link and noindex', async ({ request }) => {
  const scale = RECORDS.features.find((x: any) => x.id === 'scale');
  expect(scale.old_slugs).toEqual({ 'de-DE': 'skalierung', 'tr-TR': 'artan-kullanim' });
  for (const [locale, prefix, folder] of [['de-DE', 'de', 'plattform'], ['tr-TR', 'tr', 'platform']] as const) {
    const next = scale.translations[locale].slug;
    expect(next).toBe('scale');
    const res = await request.get(`${prefix}/${folder}/${scale.old_slugs[locale]}`);
    expect(res.status(), `${prefix}/${folder}/${scale.old_slugs[locale]}`).toBe(200);
    const html = await res.text();
    expect(html).toContain(`http-equiv="refresh" content="0; url=/${prefix}/${folder}/${next}"`);
    expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*/${prefix}/${folder}/${next}"`));
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  }
});

test('form fields have their own surface: never the page or card colour, in light and dark', { tag: '@form' }, async ({ page }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, 'de/kontakt');
    const colours = await page.evaluate(() => {
      const bg = (el: Element | null) => (el ? getComputedStyle(el).backgroundColor : '');
      const probe = document.createElement('div');
      probe.style.background = 'var(--c-surface)';
      document.body.appendChild(probe);
      const card = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return {
        page: bg(document.body),
        card,
        input: bg(document.querySelector('#form-contact-name')),
        textarea: bg(document.querySelector('#form-contact-message')),
        combo: bg(document.querySelector('#form-contact-intent-combo')),
        check: bg(document.querySelector('#form-contact-privacy')),
      };
    });
    for (const key of ['input', 'textarea', 'check'] as const) {
      expect(colours[key], `${scheme} ${key}`).not.toBe(colours.page);
      expect(colours[key], `${scheme} ${key}`).not.toBe(colours.card);
    }
    // The topic has a value already (filled), so its surface is the filled token: still not page or card.
    expect(colours.combo).not.toBe(colours.page);
    expect(colours.combo).not.toBe(colours.card);
    const result = await new AxeBuilder({ page }).include('#form-contact').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(result.violations.map((v) => v.id), scheme).toEqual([]);
  }
});
