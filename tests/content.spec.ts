import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { site } from '../src/site.config.mjs';
import { PAGES, ROUTES, label, open, rel } from './helpers';

const STATUS_LABELS: Record<string, string[]> = {
  'de-DE': ['Verfügbar', 'In Entwicklung', 'Geplant'],
  'en-GB': ['Available', 'In development', 'Planned'],
  'tr-TR': ['Hazır', 'Geliştiriliyor', 'Planlandı'],
};

test('home pages keep the real product facts', async ({ page }) => {
  for (const [path, words] of [
    ['de', ['SaaS-SDK', 'Frappe', 'MIT', 'noch nicht live']],
    ['en-gb', ['SaaS SDK', 'Frappe', 'MIT', 'not live yet']],
    ['tr', ['SaaS SDK', 'Frappe', 'MIT', 'canlı değil']],
  ] as const) {
    await open(page, path);
    const text = await page.locator('main').innerText();
    for (const w of words) expect(text, `${path}: ${w}`).toContain(w);
    await expect(page.locator('figure.diagram').first()).toBeVisible();
    await expect(page.locator('figure.diagram').first()).toHaveAttribute('aria-label', new RegExp(site.productName));
    for (const href of [site.githubOrgUrl, site.appSiteUrl, site.guidelineUrl]) {
      expect(await page.locator(`main a[href="${href}"]`).count(), `${path} links to ${href}`).toBeGreaterThan(0);
    }
  }
});

test('every status badge uses one of the three labels of its language', async ({ page }) => {
  let total = 0;
  for (const r of ROUTES) {
    await page.goto(rel(r.path));
    const labels = await page.locator('main .badge').evaluateAll((els) => els.map((e) => (e.lastChild?.textContent || '').trim()));
    for (const l of labels) expect(STATUS_LABELS[r.locale], `badge "${l}" on ${r.path}`).toContain(l);
    total += labels.length;
  }
  expect(total).toBeGreaterThan(100);
});

test('legal pages start with the draft notice in their language', async ({ page }) => {
  const notice: Record<string, string> = { 'de-DE': 'Entwurf: rechtliche Prüfung ausstehend', 'en-GB': 'Draft, awaiting legal review', 'tr-TR': 'Taslak: hukukçu onayı bekliyor' };
  for (const r of ROUTES.filter((x) => ['privacy', 'cookies', 'terms', 'accessibility', 'impressum', 'data_processing', 'subprocessors'].includes(x.id))) {
    await page.goto(rel(r.path));
    const first = page.locator('main .notice').first();
    await expect(first).toContainText(notice[r.locale]);
    const order = await page.evaluate(() => {
      const n = document.querySelector('main .notice');
      const h2 = document.querySelector('main h2:not(.sr-only h2)');
      return !!n && (!h2 || !!(n.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    expect(order, `draft notice first on ${r.path}`).toBe(true);
  }
});

test('the privacy notice tells the truth about this site', async ({ page }) => {
  for (const [path, claims] of [
    ['de/rechtliches/datenschutz', ['keine personenbezogenen Daten', 'keine Cookies', 'GitHub Pages']],
    ['en-gb/legal/privacy', ['no personal data', 'no cookies', 'GitHub Pages']],
    ['tr/yasal/gizlilik', ['kişisel veri toplamaz', 'çerez', 'GitHub Pages']],
  ] as const) {
    await open(page, path);
    const text = await page.locator('main').innerText();
    for (const c of claims) expect(text, `${path}: ${c}`).toContain(c);
  }
});

test('the site sets no cookies and loads no third-party script', async ({ page, context }) => {
  for (const path of PAGES.filter((_, i) => i % 5 === 0)) await open(page, path);
  expect(await context.cookies()).toEqual([]);
  const external = await page.evaluate(() => Array.from(document.scripts).filter((s) => s.src).map((s) => s.src));
  expect(external).toEqual([]);
});

test('no stock images, no external images, people shown as initials', async ({ page }) => {
  for (const path of ['de', 'de/unternehmen', 'en-gb/customer-stories/brightwell-analytics']) {
    await open(page, path);
    expect(await page.locator('img').count(), path).toBe(0);
    if (path !== 'de') expect(await page.locator('.avatar').count(), path).toBeGreaterThan(0);
  }
});

test('demo contact data uses only example domains and placeholder names', async () => {
  const offenders: string[] = [];
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  for (const file of walk('src/content')) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi)) {
      if (!/@example\.(com|org|net)$/i.test(m[0]) && !/@users\.noreply\.github\.com$/.test(m[0])) offenders.push(`${file}: ${m[0]}`);
    }
  }
  expect(offenders).toEqual([]);
});

test('plain-language rules: no semicolons, long dashes or "-mektedir" forms in visible text', async ({ page }) => {
  const problems: string[] = [];
  for (const path of PAGES) {
    await open(page, path);
    const text = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('script, style, pre, code, svg').forEach((n) => n.remove());
      return clone.textContent || '';
    });
    if (text.includes(';')) problems.push(`${label(path)}: semicolon`);
    if (/[—–]/.test(text)) problems.push(`${label(path)}: long dash`);
    if (/(mekte|makta)d[ıi]r/i.test(text)) problems.push(`${label(path)}: -mektedir form`);
    if (/\s(→|->)\s/.test(text)) problems.push(`${label(path)}: arrow joining ideas`);
  }
  expect(problems).toEqual([]);
});

test('product name, domains and repository links live only in the config file', async () => {
  const offenders: string[] = [];
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  for (const file of walk('src')) {
    if (file.endsWith('site.config.mjs')) continue;
    const body = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/(^|\s)\/\/.*$/gm, '$1')
      .replace(/^\s*#.*$/gm, '');
    for (const needle of ['github.com/atonota', 'atonota.github.io', 'karacaismail.github.io', 'corecore.app', 'corecore.dev']) {
      if (body.includes(needle)) offenders.push(`${file}: ${needle}`);
    }
    if (/\bcorecore\b/i.test(body.replace(/corecore-theme/g, ''))) offenders.push(`${file}: product name`);
    if (/\bidp pass\b/i.test(body)) offenders.push(`${file}: identity product name`);
  }
  expect(offenders).toEqual([]);
});
