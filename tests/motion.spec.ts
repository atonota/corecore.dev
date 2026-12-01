import { expect, test } from '@playwright/test';
import { SAMPLE_PAGES, label, open } from './helpers';

const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

/** Transition and animation durations of every element and pseudo-element, in milliseconds. */
async function motion(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const ms = (v: string) => v.split(',').map((d) => (d.trim().endsWith('ms') ? parseFloat(d) : parseFloat(d) * 1000));
    const rows: { name: string; durations: number[]; easing: string; property: string; animation: number[] }[] = [];
    for (const el of Array.from(document.querySelectorAll('*'))) {
      for (const pseudo of [null, '::before', '::after']) {
        const s = getComputedStyle(el, pseudo);
        rows.push({
          name: `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}${pseudo ?? ''}`,
          durations: ms(s.transitionDuration),
          easing: s.transitionTimingFunction,
          property: s.transitionProperty,
          animation: s.animationName === 'none' ? [0] : ms(s.animationDuration),
        });
      }
    }
    return rows;
  });
}

for (const path of SAMPLE_PAGES) {
  test(`motion ${label(path)}: only the shared curve, positive durations, never "all"`, async ({ page }) => {
    await open(page, path);
    const problems: string[] = [];
    for (const row of await motion(page)) {
      if (row.durations.every((d) => d === 0)) continue;
      if (row.property.split(',').some((p) => p.trim() === 'all')) problems.push(`${row.name}: transition-property all`);
      if (row.durations.some((d) => d <= 0)) problems.push(`${row.name}: zero duration in ${row.durations}`);
      for (const easing of row.easing.split(/,(?![^(]*\))/)) if (easing.trim() !== EASE) problems.push(`${row.name}: easing ${easing.trim()}`);
      if (row.durations.some((d) => d > 240)) problems.push(`${row.name}: duration above the token range`);
    }
    expect(problems).toEqual([]);
  });

  test(`reduced motion ${label(path)}: no transition or animation longer than 1ms`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, path);
    const long = (await motion(page))
      .filter((r) => r.durations.some((d) => d > 1) || r.animation.some((d) => d > 1))
      .map((r) => `${r.name}: ${r.durations.join('/')}ms ${r.animation.join('/')}ms`);
    expect(long).toEqual([]);
  });
}

test('disclosure state changes at once, before any visual transition ends', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, 'de');
  const states = await page.locator('.nav-toggle').evaluate((el) => {
    (el as HTMLButtonElement).click();
    const afterOpen = el.getAttribute('aria-expanded');
    (el as HTMLButtonElement).click();
    return [afterOpen, el.getAttribute('aria-expanded')];
  });
  expect(states).toEqual(['true', 'false']);
});

const logoAnimations = (page: import('@playwright/test').Page, scope: string) =>
  page.evaluate((sel) => document.getAnimations()
    .filter((a) => ((a.effect as KeyframeEffect)?.target as Element)?.closest?.(sel))
    .map((a) => ({ state: a.playState, end: (a.effect as KeyframeEffect).getComputedTiming().endTime as number })), scope);

test('animated logo: plays once within 5 seconds, rests still, replays on hover and focus; link name unchanged', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await open(page, 'de');
  const brand = page.locator('.site-header .brand');
  await expect(brand.locator('svg.mark')).toHaveAttribute('aria-hidden', 'true');
  await expect(brand).toHaveAccessibleName(/corecore/i);
  const box = await brand.boundingBox();
  const first = await logoAnimations(page, '.site-header .logo');
  expect(first.length).toBeGreaterThan(0);
  for (const a of first) expect(a.end).toBeLessThanOrEqual(5000);
  // It rests on the final logo: no animation keeps running.
  await expect.poll(async () => (await logoAnimations(page, '.site-header .logo')).filter((a) => a.state === 'running').length, { timeout: 6000 }).toBe(0);
  // No layout shift: the link box did not move or grow while the logo played.
  expect(await brand.boundingBox()).toEqual(box);
  await page.mouse.move(0, 400);
  await brand.hover();
  expect((await logoAnimations(page, '.site-header .logo')).filter((a) => a.state === 'running').length).toBeGreaterThan(0);
  await expect.poll(async () => (await logoAnimations(page, '.site-header .logo')).filter((a) => a.state === 'running').length, { timeout: 6000 }).toBe(0);
  await brand.focus();
  expect((await logoAnimations(page, '.site-header .logo')).filter((a) => a.state === 'running').length).toBeGreaterThan(0);
});

for (const [name, options] of [['reduced motion', { reducedMotion: 'reduce' as const }], ['no JavaScript', { javaScriptEnabled: false }]] as const) {
  test.describe(`animated logo with ${name}`, () => {
    test.use(options);
    test('shows the still, complete logo', async ({ page }) => {
      await open(page, 'en-gb');
      expect(await logoAnimations(page, '.logo')).toEqual([]);
      for (const sel of ['.site-header .mark-inner', '.site-footer .mark-inner', '.site-header .logo-letter >> nth=0']) {
        const style = await page.locator(sel).evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).transform]);
        expect(style).toEqual(['1', 'none']);
      }
      await expect(page.locator('.site-header .wordmark')).toHaveText('corecore');
    });
  });
}
