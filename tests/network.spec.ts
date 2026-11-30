import { expect, test } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { BASE_URL } from '../playwright.config';

// First-view budget, gzip at the zlib default level. Fonts are already compressed and count as sent.
const BUDGET = { js: 10 * 1024, css: 30 * 1024, font: 90 * 1024, html: 40 * 1024 };
const origin = new URL(BASE_URL).origin;

for (const width of [320, 1366]) {
  for (const path of ['de', 'de/produkte/sdk', 'en-gb/contact', 'tr/kaynaklar/katmanli-mimari']) {
    test(`network /${path} at ${width}: local only, no failures, within budget`, async ({ browser }, testInfo) => {
      // A cold, isolated context: no cache and no service worker.
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
      const page = await context.newPage();
      const requested: string[] = [];
      const failed: string[] = [];
      const bodies: Promise<{ type: string; url: string; size: number }>[] = [];
      page.on('request', (r) => requested.push(r.url()));
      page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
      page.on('response', (res) => {
        if (res.status() >= 400) failed.push(`${res.url()} HTTP ${res.status()}`);
        const type = res.request().resourceType();
        bodies.push(
          res
            .body()
            .then((b) => ({ type, url: res.url(), size: type === 'font' ? b.length : gzipSync(b).length }))
            .catch(() => ({ type, url: res.url(), size: 0 })),
        );
      });
      await page.goto(path);
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));

      const rows = await Promise.all(bodies);
      const sum = (type: string) => rows.filter((r) => r.type === type).reduce((s, r) => s + r.size, 0);
      // Inline scripts and styles travel inside the HTML; count them toward JS and CSS as well.
      const inline = await page.evaluate(() => ({
        js: Array.from(document.querySelectorAll('script:not([src])')).map((s) => s.textContent || '').join('\n'),
        css: Array.from(document.querySelectorAll('style')).map((s) => s.textContent || '').join('\n'),
      }));
      const used = {
        html: sum('document'),
        js: sum('script') + (inline.js ? gzipSync(Buffer.from(inline.js)).length : 0),
        css: sum('stylesheet') + (inline.css ? gzipSync(Buffer.from(inline.css)).length : 0),
        font: sum('font'),
      };
      const note = `html ${(used.html / 1024).toFixed(1)} KB, js ${(used.js / 1024).toFixed(1)} KB, css ${(used.css / 1024).toFixed(1)} KB, fonts ${(used.font / 1024).toFixed(1)} KB, requests ${requested.length}`;
      testInfo.annotations.push({ type: 'budget', description: note });
      console.log(`[${testInfo.project.name}] /${path} @${width}: ${note}`);

      expect(failed).toEqual([]);
      expect(requested.filter((u) => !u.startsWith(origin) && !u.startsWith('data:'))).toEqual([]);
      expect(rows.filter((r) => r.type === 'script').map((r) => r.url), 'no external script files').toEqual([]);
      expect(used.js).toBeLessThanOrEqual(BUDGET.js);
      expect(used.css).toBeLessThanOrEqual(BUDGET.css);
      expect(used.font).toBeLessThanOrEqual(BUDGET.font);
      expect(used.html).toBeLessThanOrEqual(BUDGET.html);
      await context.close();
    });
  }
}

test('one font face is preloaded and the home page loads no code font', async ({ page }) => {
  const fonts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fonts.push(new URL(r.url()).pathname.split('/').pop() ?? '');
  });
  await page.goto('de');
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const preloads = await page.locator('link[rel="preload"][as="font"]').count();
  expect(preloads).toBe(1);
  // The home page has no code text, so the code font is not downloaded.
  expect(fonts.filter((f) => f.includes('jetbrains'))).toEqual([]);
  expect(fonts.every((f) => /latin(-ext)?-/.test(f))).toBe(true);
});
