// Information architecture, languages and GILT checks against the built site.
import { expect, test, type APIRequestContext } from '@playwright/test';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BASE_URL } from '../playwright.config';
import { SITE_URL, SITE_BASE, SEARCH_INDEXING, company } from '../src/site.config.mjs';
import { robotsContent } from '../src/lib/seo.mjs';
import { DEFAULT_LOCALE, LOCALES, LOCALE_CODES, localPath, registryPath, detailPath } from '../src/lib/registry.mjs';
import { DATE_OPTIONS } from '../src/i18n/format.mjs';
import { RECORDS, ROUTES, rel } from './site';

const origin = new URL(BASE_URL).origin;
const abs = (sitePath: string) => `${SITE_URL}${sitePath}`;
const INDEXABLE = ROUTES.filter((r) => r.indexable);
const html = new Map<string, string>();

async function get(request: APIRequestContext, path: string) {
  if (!html.has(path)) {
    const res = await request.get(`${origin}${path}`);
    expect(res.status(), `HTTP status of ${path}`).toBe(200);
    html.set(path, await res.text());
  }
  return html.get(path)!;
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? null;
// Language versions only: the Atom feed link is also rel="alternate", but it has no hreflang.
const alternates = (doc: string) =>
  Array.from(doc.matchAll(/<link[^>]*rel="alternate"[^>]*>/g)).filter((m) => attr(m[0], 'hreflang')).map((m) => ({ hreflang: attr(m[0], 'hreflang')!, href: attr(m[0], 'href')! }));
const hrefsIn = (doc: string, from: string, to: string) => {
  const start = doc.indexOf(from);
  const end = doc.indexOf(to, start);
  return Array.from(doc.slice(start, end).matchAll(/href="([^"]+)"/g)).map((m) => m[1].replace(/&amp;/g, '&'));
};

test('message files have the same keys and no empty value', () => {
  const keys = (node: any, prefix = ''): string[] =>
    Object.entries(node).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));
  const files = Object.fromEntries(LOCALE_CODES.map((l) => [l, JSON.parse(readFileSync(join('src/i18n', `${l}.json`), 'utf8'))]));
  // Plural objects follow each language's Intl.PluralRules categories (Russian needs one, few, many
  // and other; German and English need one and other), so the category part is compared as "plural".
  const PLURAL = /\.(zero|one|two|few|many|other)$/;
  const pluralBase = (file: any, k: string) => {
    const base = k.replace(PLURAL, '');
    const node = base.split('.').reduce((n: any, p) => n?.[p], file);
    return node && typeof node === 'object' && Object.keys(node).every((c) => /^(zero|one|two|few|many|other)$/.test(c));
  };
  const shapeOf = (file: any) => [...new Set(keys(file).map((k) => (PLURAL.test(k) && pluralBase(file, k) ? k.replace(PLURAL, '.<plural>') : k)))].sort();
  const reference = shapeOf(files['de-DE']);
  for (const locale of LOCALE_CODES) {
    expect(shapeOf(files[locale]), `keys of ${locale}`).toEqual(reference);
    // Every plural object has its "other" form, and all forms Intl.PluralRules needs for the language.
    const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    // A plural object is one whose children are all plural categories (form options named "other" are not).
    const at = (path: string) => path.split('.').reduce((n: any, p) => n?.[p], files[locale]);
    const plurals = [...new Set(keys(files[locale]).filter((k) => PLURAL.test(k)).map((k) => k.replace(PLURAL, '')))].filter((base) =>
      Object.keys(at(base)).every((c) => /^(zero|one|two|few|many|other)$/.test(c)));
    for (const base of plurals) for (const c of needed) expect(keys(files[locale]), `${locale} ${base}.${c}`).toContain(`${base}.${c}`);
    const empty = keys(files[locale]).filter((k) => !String(k.split('.').reduce((n: any, p) => n[p], files[locale])).trim());
    expect(empty, `empty messages in ${locale}`).toEqual([]);
  }
  const glossary = JSON.parse(readFileSync('src/i18n/glossary.json', 'utf8'));
  for (const term of glossary.terms) for (const l of LOCALE_CODES) expect(term[l], `glossary ${term.id} ${l}`).toBeTruthy();
});

test('canonical is self-referencing and hreflang is absolute, reciprocal, with x-default to de-DE', async ({ request }) => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const doc = await get(request, r.path);
    const canonical = doc.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (canonical !== abs(r.path)) problems.push(`${r.path}: canonical ${canonical}`);
    const alts = alternates(doc);
    const expected = ROUTES.filter((x) => x.collection === r.collection && x.id === r.id && x.indexable).map((x) => ({ hreflang: x.locale, href: abs(x.path) }));
    // Regional codes only; the language-only codes (en, de, tr) repeat them (tests/seo-framework.spec.ts).
    const own = alts.filter((a) => a.hreflang !== 'x-default' && a.hreflang.includes('-'));
    if (JSON.stringify(own) !== JSON.stringify(expected)) problems.push(`${r.path}: hreflang ${JSON.stringify(own)}`);
    if (!own.some((a) => a.hreflang === r.locale && a.href === abs(r.path))) problems.push(`${r.path}: no self alternate`);
    const de = expected.find((a) => a.hreflang === DEFAULT_LOCALE);
    const xd = alts.find((a) => a.hreflang === 'x-default');
    if (de ? xd?.href !== de.href : xd) problems.push(`${r.path}: x-default ${xd?.href}`);
    for (const a of alts) if (!a.href.startsWith('https://')) problems.push(`${r.path}: relative alternate ${a.href}`);
  }
  // Reciprocity: every alternate page lists this page back.
  for (const r of INDEXABLE) {
    const doc = await get(request, r.path);
    for (const a of alternates(doc).filter((x) => x.hreflang !== 'x-default')) {
      const other = await get(request, a.href.slice(SITE_URL.length));
      if (!alternates(other).some((b) => b.href === abs(r.path))) problems.push(`${a.href} does not link back to ${r.path}`);
    }
  }
  expect(problems).toEqual([]);
});

test('sitemap.xml lists exactly the published indexable pages and every URL answers 200', async ({ request }) => {
  const xml = await (await request.get(`${origin}${SITE_BASE}/sitemap.xml`)).text();
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
  expect(locs.sort()).toEqual(INDEXABLE.map((r) => abs(r.path)).sort());
  for (const loc of locs) {
    const res = await request.get(`${origin}${loc.slice(SITE_URL.length)}`);
    expect(res.status(), loc).toBe(200);
  }
  // Drafts and system pages never appear.
  expect(xml).not.toContain(localPath('de-DE', registryPath('thank_you', 'de-DE')));
});

test('drafts never appear in navigation, footers, sitemaps, hreflang or the build', async ({ request }) => {
  const draftPaths: string[] = [];
  for (const [collection, list] of Object.entries(RECORDS)) {
    for (const record of list as any[]) {
      for (const locale of LOCALE_CODES) {
        const tr = record.translations[locale];
        if (tr.status === 'published') continue;
        if (collection === 'pages') draftPaths.push(localPath(locale, registryPath(record.id, locale)));
        else draftPaths.push(localPath(locale, detailPath(collection === 'resources' && record.kind === 'news' ? 'news' : collection, tr.slug, locale)));
      }
    }
  }
  expect(draftPaths.length, 'the content has at least one draft').toBeGreaterThan(0);
  const dist = join(process.cwd(), 'dist');
  const files: string[] = [];
  const walk = (dir: string) => readdirSync(dir).forEach((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : files.push(join(dir, n))));
  walk(dist);
  for (const file of files.filter((f) => /\.(html|xml|txt)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    for (const p of draftPaths) {
      expect(text.includes(`"${p}"`) || text.includes(`>${SITE_URL}${p}<`) || text.includes(`"${SITE_URL}${p}"`), `${relative(dist, file)} mentions draft ${p}`).toBe(false);
    }
  }
  for (const p of draftPaths) expect((await request.get(`${origin}${p}`)).status(), p).toBe(404);
});

test('every header and footer link resolves to a published page', async ({ request }) => {
  const published = new Set(ROUTES.map((r) => r.path));
  const problems: string[] = [];
  for (const r of ROUTES) {
    const doc = await get(request, r.path);
    const links = [...hrefsIn(doc, '<header', '</header>'), ...hrefsIn(doc, '<footer', '</footer>')];
    for (const href of links) {
      if (/^https?:/.test(href)) continue;
      const path = href.split('?')[0];
      if (path.endsWith('/favicon.svg')) continue;
      if (!published.has(path)) problems.push(`${r.path} -> ${href}`);
    }
  }
  expect([...new Set(problems)]).toEqual([]);
});

test('the language selector lists Deutsch, English (UK), Türkçe and goes to the same record', async ({ page }) => {
  const names = LOCALES.map((l) => l.name);
  for (const r of ROUTES.filter((x) => x.kind === 'detail' || ['home', 'products', 'contact', 'thank_you'].includes(x.id))) {
    await page.goto(rel(r.path));
    const options = await page.locator('#dd-language > li').evaluateAll((lis) =>
      lis.map((li) => {
        const a = li.querySelector('a');
        const name = li.querySelector('[lang]')?.textContent?.trim() ?? a?.textContent?.trim();
        return { name, href: a?.getAttribute('href') ?? null, current: !!li.querySelector('[aria-current="true"]'), off: !!li.querySelector('[aria-disabled="true"]') };
      }),
    );
    expect(options.map((o) => o.name), r.path).toEqual(names);
    for (const [i, l] of LOCALES.entries()) {
      const target = ROUTES.find((x) => x.collection === r.collection && x.id === r.id && x.locale === l.code);
      if (l.code === r.locale) expect(options[i].current, `${r.path} current ${l.code}`).toBe(true);
      else if (target) expect(options[i].href, `${r.path} -> ${l.code}`).toBe(target.path);
      else expect(options[i].off, `${r.path} disabled ${l.code}`).toBe(true);
    }
  }
});

test('an unpublished translation shows a disabled "not yet available" option', async ({ page }) => {
  const notAvailable: Record<string, string> = { 'de-DE': 'Noch nicht verfügbar', 'en-GB': 'Not yet available', 'tr-TR': 'Henüz mevcut değil', 'ru-RU': 'Пока недоступно' };
  let checked = 0;
  for (const r of ROUTES) {
    const missing = LOCALE_CODES.filter((l) => !ROUTES.some((x) => x.collection === r.collection && x.id === r.id && x.locale === l));
    if (!missing.length) continue;
    await page.goto(rel(r.path));
    for (const l of missing) {
      const option = page.locator(`#dd-language .lang-off:has([lang="${l}"])`);
      await expect(option).toHaveCount(1);
      await expect(option).toHaveAttribute('aria-disabled', 'true');
      await expect(option.locator('.lang-note')).toHaveText(notAvailable[r.locale]);
      expect(await page.locator(`link[rel="alternate"][hreflang="${l}"]`).count()).toBe(0);
    }
    checked += 1;
  }
  expect(checked, 'at least one record has an unpublished translation').toBeGreaterThan(0);
});

test('every detail page links back to its listing page', async ({ request }) => {
  for (const r of ROUTES.filter((x) => x.kind === 'detail')) {
    const doc = await get(request, r.path);
    const parent = { products: 'products', features: 'platform', services: 'services', solutions: 'solutions', customer_stories: 'customers', resources: 'resources', news: 'news', jobs: 'careers' }[r.template as string]!;
    const listing = localPath(r.locale, registryPath(parent, r.locale));
    const main = doc.slice(doc.indexOf('<main'), doc.indexOf('</main>'));
    expect(main.includes(`href="${listing}"`), `${r.path} links to ${listing}`).toBe(true);
  }
});

test('relations appear on both sides', async ({ request }) => {
  const problems: string[] = [];
  const route = (collection: string, id: string, locale: string) => ROUTES.find((x) => x.collection === collection && x.id === id && x.locale === locale);
  const mainOf = async (path: string) => {
    const doc = await get(request, path);
    return doc.slice(doc.indexOf('<main'), doc.indexOf('</main>'));
  };
  const pairs: [string, string, string][] = [
    ['solutions', 'product_ids', 'products'],
    ['customer_stories', 'product_ids', 'products'],
    ['customer_stories', 'solution_ids', 'solutions'],
    ['services', 'product_ids', 'products'],
    ['solutions', 'service_ids', 'services'],
  ];
  let count = 0;
  for (const [from, field, to] of pairs) {
    for (const record of RECORDS[from]) {
      for (const id of record[field] ?? []) {
        for (const locale of LOCALE_CODES) {
          const a = route(from, record.id, locale);
          const b = route(to, id, locale);
          if (!a || !b) continue;
          count += 1;
          if (!(await mainOf(a.path)).includes(`href="${b.path}"`)) problems.push(`${a.path} does not link to ${b.path}`);
          if (!(await mainOf(b.path)).includes(`href="${a.path}"`)) problems.push(`${b.path} does not link back to ${a.path}`);
        }
      }
    }
  }
  expect(count).toBeGreaterThan(20);
  expect(problems).toEqual([]);
});

test('main content stays in the page language', async ({ page }) => {
  // Function words that only one of the three languages uses. Names and product terms are not counted.
  const WORDS: Record<string, string[]> = {
    'de-DE': ['und', 'der', 'die', 'das', 'ist', 'nicht', 'für', 'auf', 'wir', 'sie', 'eine', 'werden', 'oder'],
    'en-GB': ['the', 'and', 'is', 'with', 'for', 'your', 'not', 'this', 'that', 'you', 'are', 'our', 'we'],
    'tr-TR': ['ve', 'bir', 'bu', 'için', 'ile', 'değil', 'olarak', 'gibi', 'daha', 'çok', 'olan', 'veya'],
  };
  const problems: string[] = [];
  for (const r of ROUTES) {
    await page.goto(rel(r.path));
    const words = await page.evaluate((locale) => {
      const main = document.querySelector('main')!.cloneNode(true) as HTMLElement;
      // Text in another language is marked with its own lang attribute and is left out.
      main.querySelectorAll('[lang], script, style, svg, pre, code, .logos, address, .table-wrap').forEach((n) => {
        if (n.getAttribute('lang') !== locale) n.remove();
      });
      return (main.textContent || '').toLowerCase().match(/[\p{L}]+/gu) ?? [];
    }, r.locale);
    for (const [other, list] of Object.entries(WORDS)) {
      if (other === r.locale) continue;
      const hits = words.filter((w) => list.includes(w));
      if (hits.length / Math.max(words.length, 1) > 0.02) problems.push(`${r.path}: ${other} words ${hits.slice(0, 8).join(' ')}`);
    }
  }
  expect(problems).toEqual([]);
});

test('dates and numbers use the page locale', async ({ page }) => {
  const problems: string[] = [];
  for (const r of ROUTES.filter((x) => ['home', 'company', 'investors', 'trust'].includes(x.id) || x.collection === 'resources' || x.id === 'cloud')) {
    await page.goto(rel(r.path));
    const items = await page.evaluate(() => ({
      times: Array.from(document.querySelectorAll('time[datetime]')).map((t) => ({ iso: t.getAttribute('datetime')!, text: t.textContent!.trim(), lang: (t.closest('[lang]') as HTMLElement).lang })),
      data: Array.from(document.querySelectorAll('data[value]')).map((d) => ({ value: Number(d.getAttribute('value')), text: d.textContent!.trim(), lang: (d.closest('[lang]') as HTMLElement).lang })),
    }));
    for (const t of items.times) {
      const expected = new Intl.DateTimeFormat(t.lang, DATE_OPTIONS as Intl.DateTimeFormatOptions).format(new Date(`${t.iso}T00:00:00Z`));
      if (t.text !== expected) problems.push(`${r.path}: date "${t.text}" should be "${expected}"`);
    }
    for (const d of items.data) {
      const expected = new Intl.NumberFormat(d.lang, { maximumFractionDigits: 2 }).format(d.value);
      if (!d.text.includes(expected)) problems.push(`${r.path}: number "${d.text}" should contain "${expected}"`);
    }
  }
  expect(problems).toEqual([]);
});

test('the root address sends visitors to the German home page without guessing', async ({ request }) => {
  const res = await request.get(`${origin}${SITE_BASE}/`);
  expect(res.status()).toBe(200);
  const doc = await res.text();
  const home = localPath(DEFAULT_LOCALE, '');
  expect(doc).toContain(`<meta http-equiv="refresh" content="0; url=${home}">`);
  expect(doc).toContain(`<link rel="canonical" href="${abs(home)}">`);
  expect(doc).toContain(`<meta name="robots" content="${robotsContent({ indexing: SEARCH_INDEXING, noindex: true })}">`);
  expect(doc).toContain(`href="${home}"`);
  expect(doc).not.toMatch(/navigator\.language|accept-language/i);
});

for (const [path, lang, title, homeText] of [
  ['de/gibt-es-nicht', 'de-DE', 'Seite nicht gefunden', 'Zur Startseite'],
  ['en-gb/does-not-exist', 'en-GB', 'Page not found', 'Go to the home page'],
  ['tr/yok-boyle-bir-sayfa', 'tr-TR', 'Sayfa bulunamadı', 'Ana sayfaya dön'],
] as const) {
  test(`an unknown address under /${path.split('/')[0]} shows the 404 page in its language first`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    expect(await page.title()).toContain(title);
    await expect(page.locator('.nf-block').first()).toHaveAttribute('lang', lang);
    await expect(page.locator('.nf-block').first().getByRole('link', { name: homeText })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', robotsContent({ indexing: SEARCH_INDEXING, noindex: true })!);
    // A minimal header: the logo and the three locale homes, no German-only navigation.
    await expect(page.locator('.nav-main')).toHaveCount(0);
    for (const home of ['de', 'en-gb', 'tr']) {
      await expect(page.locator(`header .min-langs a[href="${localPath(home === 'de' ? 'de-DE' : home === 'en-gb' ? 'en-GB' : 'tr-TR', '')}"]`)).toHaveCount(1);
    }
  });
}

test('without JavaScript the 404 page lists Deutsch, English (UK), Türkçe, Русский in this order', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const response = await page.goto('tr/yok-boyle-bir-sayfa');
  expect(response?.status()).toBe(404);
  expect(await page.locator('.nf-block').evaluateAll((els) => els.map((e) => e.getAttribute('lang')))).toEqual(['de-DE', 'en-GB', 'tr-TR', 'ru-RU']);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de-DE');
  await context.close();
});

test('every page whose path is also a folder has an identical folder index copy', () => {
  const dist = join(process.cwd(), 'dist');
  const files: string[] = [];
  const walk = (dir: string) => readdirSync(dir).forEach((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : files.push(join(dir, n))));
  walk(dist);
  let copies = 0;
  for (const file of files.filter((f) => f.endsWith('.html') && !f.endsWith('/index.html'))) {
    const folder = file.slice(0, -'.html'.length);
    if (!existsSync(folder) || !statSync(folder).isDirectory()) continue;
    const copy = join(folder, 'index.html');
    expect(existsSync(copy), `${relative(dist, copy)} exists`).toBe(true);
    expect(readFileSync(copy).equals(readFileSync(file)), `${relative(dist, copy)} equals ${relative(dist, file)}`).toBe(true);
    copies += 1;
  }
  expect(copies, 'locale homes and listing pages have copies').toBeGreaterThanOrEqual(3 + 3 * 6);
  const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
  expect(sitemap).not.toContain('index.html');
  expect(sitemap).not.toMatch(/<loc>[^<]+\/<\/loc>/);
});

test('robots.txt and security.txt', async ({ request }) => {
  const robots = await (await request.get(`${origin}${SITE_BASE}/robots.txt`)).text();
  expect(robots).toContain(`Sitemap: ${SITE_URL}${SITE_BASE}/sitemap.xml`);
  const res = await request.get(`${origin}${SITE_BASE}/.well-known/security.txt`);
  expect(res.status()).toBe(200);
  const body = await res.text();
  const field = (name: string) => body.match(new RegExp(`^${name}: (.+)$`, 'm'))?.[1];
  expect(field('Contact')).toMatch(/^https:\/\/github\.com\/.+\/security\/advisories\/new$/);
  expect(field('Preferred-Languages')).toBe('de, en, tr');
  expect(field('Canonical')).toBe(`${SITE_URL}${SITE_BASE}/.well-known/security.txt`);
  expect(field('Policy')).toBe(abs(localPath('de-DE', registryPath('trust', 'de-DE'))));
  const days = (new Date(field('Expires') ?? '').getTime() - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(300);
  expect(days).toBeLessThanOrEqual(366);
});

test('the footer shows company information and the copyright line from the settings', async ({ request }) => {
  const year = new Date().getUTCFullYear();
  for (const locale of LOCALE_CODES) {
    const doc = await get(request, localPath(locale, ''));
    const footer = doc.slice(doc.indexOf('<footer'), doc.indexOf('</footer>'));
    if (company.legal_company_name) {
      expect(footer).toContain(`© ${year} ${company.legal_company_name}`);
      expect(footer).toContain('<address');
      expect(footer).toContain(company.registered_address);
    } else {
      expect(footer).not.toContain('<address');
      expect(footer).not.toContain('©');
    }
    // Register and tax details are not shown in the footer (owner's decision, 1 December 2026).
    expect(footer).not.toContain(company.tax_number);
    expect(footer).not.toContain(company.tax_office);
    expect(footer).not.toMatch(/HRB|Registergericht|Amtsgericht/);
    // The cookie settings link reopens the consent banner; without JavaScript it leads to the policy.
    const settings = footer.match(/<a[^>]*data-consent-open-link[^>]*>([^<]+)<\/a>/);
    expect(settings?.[1]).toBe({ 'de-DE': 'Cookie-Einstellungen', 'en-GB': 'Cookie settings', 'tr-TR': 'Çerez ayarları', 'ru-RU': 'Настройки cookie' }[locale]);
    expect(settings?.[0]).toContain(`href="${localPath(locale, registryPath('cookies', locale))}"`);
  }
});
