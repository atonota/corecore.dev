// Public demo mode (YAYIN.md step 3): while any demo item remains, every page shows a notice bar
// in its language and carries noindex, and robots.txt disallows crawling. The site lives at the
// root of its custom domain (step 2).
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SITE_BASE, SITE_URL } from '../src/site.config.mjs';
import { demoItems } from '../scripts/demo-items.mjs';
import { VIEWPORTS, open, pageOverflow } from './helpers';

const NOTICE: Record<string, string> = {
  'de-DE': 'Diese Website ist im Aufbau. Kundengeschichten, Personen, Preise und Neuigkeiten sind Beispielinhalte.',
  'en-GB': 'This website is under construction. Customer stories, people, prices and news are sample content.',
  'tr-TR': 'Bu site yapım aşamasında. Müşteri hikâyeleri, kişiler, fiyatlar ve haberler örnek içeriktir.',
};
const DEMO = demoItems().length > 0;
const DIST = 'dist';
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

test('production addresses: the custom domain at its root', () => {
  expect(SITE_URL).toBe(process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : 'https://corecore.dev');
  expect(SITE_BASE).toBe('');
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  for (const loc of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) expect(loc[1]).toMatch(/^https:\/\/corecore\.dev\/(de|en-gb|tr)(\/|$)/);
  const home = readFileSync(join(DIST, 'de.html'), 'utf8');
  expect(home).toContain('<link rel="canonical" href="https://corecore.dev/de">');
  expect(home).toContain('hreflang="x-default" href="https://corecore.dev/de"');
  expect(home).not.toContain('/corecore.dev/');
});

test('every built page shows the notice bar in its language and carries noindex while demo content remains', () => {
  test.skip(!DEMO, 'no demo content left: the strict publish lock applies');
  const problems: string[] = [];
  for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8');
    const lang = html.match(/<html lang="([^"]+)"/)?.[1] ?? '';
    const where = relative(DIST, file);
    if (!html.includes('<meta name="robots" content="noindex">')) problems.push(`${where}: no noindex`);
    if (!html.includes('class="demo-bar"')) problems.push(`${where}: no notice bar`);
    else if (!html.includes(NOTICE[lang])) problems.push(`${where}: notice not in ${lang}`);
  }
  expect(problems).toEqual([]);
  const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  expect(robots).toMatch(/^User-agent: \*\nDisallow: \/$/m);
});

for (const [path, locale] of [['de', 'de-DE'], ['en-gb/products', 'en-GB'], ['tr/sirket', 'tr-TR']] as const) {
  test(`the notice bar sits at the very top of /${path} at every width`, async ({ page }) => {
    test.skip(!DEMO, 'no demo content left');
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await open(page, path);
      const bar = page.locator('.demo-bar');
      await expect(bar).toHaveText(NOTICE[locale]);
      const box = await bar.boundingBox();
      expect(box?.y, `bar at the top at ${vp.name}`).toBe(0);
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
      // The bar is not a Tab stop: the skip link stays the first focusable element.
      expect(await bar.locator('a, button, [tabindex]').count()).toBe(0);
    }
  });
}

test('the 404 page shows the notice bar in the language it puts first', async ({ page }) => {
  test.skip(!DEMO, 'no demo content left');
  await page.goto('en-gb/does-not-exist');
  await expect(page.locator('.demo-bar')).toHaveText(NOTICE['en-GB']);
  await page.goto('tr/yok-boyle-bir-sayfa');
  await expect(page.locator('.demo-bar')).toHaveText(NOTICE['tr-TR']);
});
