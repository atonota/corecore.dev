import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { PAGES, SAMPLE_PAGES, label, open } from './helpers';
import { FORM_ON, NEEDS_FORM } from './form-state';

// Automated rules cover part of WCAG 2.2 AA; they do not prove full conformance.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function violations(page: import('@playwright/test').Page) {
  // Colours change with a short transition after a theme switch (both directions, by design).
  // Contrast is measured on the settled colours, never in the middle of a transition.
  // Items that fade in on entering the view are shown first: axe scrolls to elements, which would start
  // their fade and measure the text half transparent.
  await page.evaluate(() => {
    document.querySelectorAll('[data-reveal="wait"]').forEach((el) => el.setAttribute('data-reveal', 'in'));
    void document.body.offsetHeight;
    return Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline).map((a) => a.finished.catch(() => undefined)));
  });
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return result.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);
}

// Every page in light at 320 and in dark at 1366; sample pages in all four combinations.
for (const path of PAGES) {
  test(`axe ${label(path)}: light 320 and dark 1366`, async ({ page }) => {
    for (const [scheme, width] of [['light', 320], ['dark', 1366]] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await open(page, path);
      expect(await violations(page), `axe at ${width} in ${scheme}`).toEqual([]);
    }
  });
}

for (const path of SAMPLE_PAGES) {
  test(`axe ${label(path)}: dark 320 and light 1366`, async ({ page }) => {
    for (const [scheme, width] of [['dark', 320], ['light', 1366]] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await open(page, path);
      expect(await violations(page), `axe at ${width} in ${scheme}`).toEqual([]);
    }
  });
}

test('open menus and dropdowns pass axe in both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, 'de');
    await page.locator('.nav-toggle').click();
    await page.locator('#site-nav .nav-group-btn').first().click();
    expect(await violations(page), `menu at 320 in ${scheme}`).toEqual([]);
    await page.setViewportSize({ width: 1366, height: 900 });
    await open(page, 'en-gb');
    await page.locator('.lang-btn').click();
    expect(await violations(page), `language dropdown in ${scheme}`).toEqual([]);
  }
});

test('form errors pass axe', { tag: '@form' }, async ({ page }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  await open(page, 'de/kontakt');
  await page.getByRole('button', { name: 'Anfrage senden' }).click();
  await expect(page.locator('.form-errors')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('landmarks, skip link and named SVGs on every page', async ({ page }) => {
  // One test visits every page (over 220 since the platform pages came, 25 December 2026): the time
  // limit grows with the page count, so a slower CI runner does not cut it off.
  test.setTimeout(Math.max(90_000, PAGES.length * 1_000));
  for (const path of PAGES) {
    await open(page, path);
    await expect(page.locator('header.site-header')).toHaveCount(1);
    await expect(page.locator('main#main')).toHaveCount(1);
    await expect(page.locator('footer.site-footer')).toHaveCount(1);
    const first = await page.evaluate(() => document.querySelector('a[href], button, input, [tabindex="0"], summary')?.className ?? '');
    expect(first, `first focusable element on ${label(path)}`).toBe('skip-link');
    const unnamed = await page.evaluate(() =>
      Array.from(document.querySelectorAll('svg'))
        .filter((s) => s.getAttribute('aria-hidden') !== 'true')
        .filter((s) => !(s.getAttribute('role') === 'img' && (s.getAttribute('aria-labelledby') || s.getAttribute('aria-label'))))
        .map((s) => s.outerHTML.slice(0, 60)),
    );
    expect(unnamed, `SVG without a name on ${label(path)}`).toEqual([]);
  }
});
