// Answer engines and search engines (owner's brief of 26 December 2026). AI crawlers, training crawlers
// included, read the site, so what they read must be real, complete without JavaScript, correctly dated
// and described by valid structured data.
import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isPublished } from '../src/lib/site-data.mjs';
import { SITE_BASE, SITE_URL } from '../src/site.config.mjs';
import { LOCALE_CODES } from '../src/lib/registry.mjs';
import { ROUTES, RECORDS, rel } from './site';

const DIST = 'dist';
const fileOf = (path: string) => join(DIST, `${path.slice(SITE_BASE.length + 1)}.html`);
const html = (path: string) => readFileSync(fileOf(path), 'utf8');
const INDEXABLE = ROUTES.filter((r: any) => r.indexable);
const graphOf = (doc: string) =>
  [...doc.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1])['@graph'] ?? [JSON.parse(m[1])]);
const main = (doc: string) => doc.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
const words = (s: string) => s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean);

// ---------------------------------------------------------------- sample content
// Owner's decision (26 December 2026): sample content never reaches a reader or a crawler. A record
// marked demo: true is not published, and a section marked demo: true is not rendered.
test('no sample record (demo: true) is published in any language', () => {
  const all = Object.entries(RECORDS).flatMap(([collection, list]: [string, any]) => (list as any[]).map((r) => ({ collection, r })));
  const published = all.filter(({ r }) => r.demo && LOCALE_CODES.some((l) => isPublished(r, l))).map(({ collection, r }) => `${collection}/${r.id}`);
  expect(published).toEqual([]);
  expect(ROUTES.filter((r: any) => r.record.demo).map((r: any) => r.path)).toEqual([]);
});

test('no sample section (demo: true) is rendered on a published page', () => {
  const problems: string[] = [];
  for (const r of ROUTES) {
    for (const s of (r.record.sections ?? []).filter((x: any) => x.demo)) {
      if (new RegExp(`<section[^>]*\\sid="${s.id}"`).test(html(r.path))) problems.push(`${r.path}#${s.id}`);
    }
  }
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- content without JavaScript
// Crawlers read the HTML as delivered. With JavaScript switched off, each page shows its heading, its
// summary and published section headings. The retired status legend must stay out of the HTML.
test.describe('content without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  const sample = LOCALE_CODES.flatMap((locale) => {
    const mine = INDEXABLE.filter((r: any) => r.locale === locale);
    const pick = (pred: (r: any) => boolean) => mine.find(pred);
    return [
      pick((r: any) => r.id === 'home'),
      pick((r: any) => r.id === 'platform'),
      pick((r: any) => r.collection === 'features'),
      pick((r: any) => r.collection === 'products'),
      pick((r: any) => r.id === 'about_product'),
      pick((r: any) => r.id === 'product_faq'),
      pick((r: any) => r.id === 'comparison'),
      pick((r: any) => r.id === 'sla'),
      pick((r: any) => r.collection === 'resources'),
    ].filter(Boolean);
  });
  for (const r of sample) {
    test(`${r.path}: heading, summary, sections and answers are in the delivered HTML`, async ({ page }) => {
      await page.goto(rel(r.path));
      const tr = r.record.translations[r.locale];
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main h1')).toBeVisible();
      const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
      expect(text.length, r.path).toBeGreaterThan(400);
      for (const s of r.record.sections ?? []) {
        const title = tr.texts?.[s.id]?.title;
        if (s.type === 'legend') {
          await expect(page.locator('main .section-legend')).toHaveCount(0);
          if (title) expect(text, `${r.path} retired status heading`).not.toContain(title);
          continue;
        }
        if (!title || s.demo || s.type === 'collection' || s.type === 'cta') continue;
        expect(text, `${r.path} section ${s.id}`).toContain(title.replace(/\{\{[a-z_]+\}\}/g, '').trim().split(' ').slice(-2).join(' '));
      }
      // FAQ answers sit in the HTML (details/summary), visible to a reader who opens them.
      const answers = page.locator('main details');
      for (let i = 0; i < (await answers.count()); i++) expect((await answers.nth(i).innerText()).length).toBeGreaterThan(10);
    });
  }
});

test('every indexable page delivers its main text in the HTML, not through scripts', () => {
  const thin: string[] = [];
  for (const r of INDEXABLE) {
    const m = main(html(r.path));
    if (!/<h1[\s>]/.test(m) || words(m).length < 60) thin.push(`${r.path} (${words(m).length} words)`);
  }
  expect(thin).toEqual([]);
});

// ---------------------------------------------------------------- dates
// lastmod in the sitemap, DCTERMS.modified and JSON-LD dateModified are one date: the last commit of the
// record's own file (the date the site's statements were checked when the file has no commit yet).
const gitDate = (file: string) => {
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};
test('sitemap lastmod, DCTERMS.modified and JSON-LD dateModified match the record file history', () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const lastmod = new Map([...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const doc = html(r.path);
    const dc = doc.match(/<meta name="DCTERMS\.modified" content="([^"]+)"/)?.[1];
    const page = graphOf(doc).find((n: any) => n['@id']?.endsWith('#webpage'));
    const own = gitDate(`src/content/${r.collection}/${r.id}.yaml`);
    if (own && dc !== own) problems.push(`${r.path}: DCTERMS.modified ${dc}, file history ${own}`);
    if (page?.dateModified !== dc) problems.push(`${r.path}: JSON-LD ${page?.dateModified} vs DC ${dc}`);
    if (lastmod.get(`${SITE_URL}${r.path}`) !== dc) problems.push(`${r.path}: sitemap ${lastmod.get(`${SITE_URL}${r.path}`)} vs DC ${dc}`);
  }
  expect(problems).toEqual([]);
});

// ---------------------------------------------------------------- structured data
const REQUIRED: Record<string, string[]> = {
  Organization: ['name', 'url', 'logo', 'sameAs'],
  WebSite: ['name', 'url', 'publisher', 'inLanguage'],
  BreadcrumbList: ['itemListElement'],
  SoftwareApplication: ['name', 'url', 'applicationCategory', 'operatingSystem'],
  Product: ['name', 'url', 'brand', 'offers'],
  Offer: ['price', 'priceCurrency', 'url'],
  TechArticle: ['headline', 'dateModified', 'author', 'publisher', 'inLanguage'],
  HowTo: ['name', 'step'],
  HowToStep: ['name', 'text', 'position'],
  FAQPage: ['mainEntity'],
  Question: ['name', 'acceptedAnswer'],
  SoftwareSourceCode: ['name', 'codeRepository', 'license'],
};
const walkNodes = (n: any, out: any[] = []): any[] => {
  if (Array.isArray(n)) n.forEach((x) => walkNodes(x, out));
  else if (n && typeof n === 'object') {
    if (n['@type']) out.push(n);
    Object.values(n).forEach((v) => walkNodes(v, out));
  }
  return out;
};
test('every JSON-LD block parses and every typed node has its required properties', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    let nodes: any[] = [];
    try {
      nodes = walkNodes(graphOf(html(r.path)));
    } catch (e) {
      problems.push(`${r.path}: JSON-LD does not parse`);
      continue;
    }
    for (const n of nodes) {
      const types = [n['@type']].flat();
      for (const t of types) for (const key of REQUIRED[t] ?? []) if (n[key] === undefined || n[key] === '' || (Array.isArray(n[key]) && !n[key].length)) problems.push(`${r.path}: ${t} without ${key}`);
    }
    const ids = nodes.map((n) => n['@id']).filter(Boolean);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i && nodes.filter((n) => n['@id'] === id && Object.keys(n).length > 1).length > 1);
    if (dup.length) problems.push(`${r.path}: node ids defined twice: ${[...new Set(dup)].join(', ')}`);
  }
  expect(problems).toEqual([]);
});

test('the organisation names the GitHub organisation and the public repositories', () => {
  const nodes = walkNodes(graphOf(html(INDEXABLE.find((r: any) => r.id === 'home')!.path)));
  const org = nodes.find((n) => n['@type'] === 'Organization');
  expect(org.sameAs).toContain('https://github.com/atonota');
  const code = nodes.filter((n) => n['@type'] === 'SoftwareSourceCode').map((n) => n.codeRepository);
  for (const repo of ['https://github.com/atonota/corecore', 'https://github.com/atonota/corecore-web', 'https://github.com/atonota/idpass']) expect(code).toContain(repo);
});

test('offers in structured data repeat only the prices the page shows', () => {
  const problems: string[] = [];
  let offers = 0;
  for (const r of INDEXABLE) {
    const doc = html(r.path);
    const text = words(main(doc)).join(' ');
    for (const o of walkNodes(graphOf(doc)).filter((n) => n['@type'] === 'Offer')) {
      offers++;
      const shown = new Intl.NumberFormat(r.locale, { maximumFractionDigits: 0 }).format(Number(o.price));
      if (!text.includes(shown)) problems.push(`${r.path}: offer ${o.price} ${o.priceCurrency} is not on the page`);
      if (o.priceCurrency !== 'USD') problems.push(`${r.path}: offer in ${o.priceCurrency}`);
    }
  }
  expect(problems).toEqual([]);
  expect(offers).toBeGreaterThan(0);
});

test('step-by-step guides carry HowTo data whose steps are the visible steps', () => {
  const guides = INDEXABLE.filter((r: any) => r.collection === 'resources' && /^kb-/.test(r.id));
  expect(guides.length).toBeGreaterThan(0);
  for (const r of guides) {
    const doc = html(r.path);
    const howto = walkNodes(graphOf(doc)).find((n) => n['@type'] === 'HowTo');
    expect(howto, r.path).toBeTruthy();
    const visible = [...main(doc).matchAll(/<ol[\s\S]*?<\/ol>/g)].flatMap((m) => [...m[0].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((x) => words(x[1]).join(' ')));
    // Typographic quotes on the page, plain quotes in the data: compare without the quote style.
    const plain = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d\u201e]/g, '"');
    for (const step of howto.step) expect(visible.some((v) => plain(v).startsWith(plain(words(step.text).join(' ')).slice(0, 30))), `${r.path}: ${step.text}`).toBe(true);
  }
});

// ---------------------------------------------------------------- fact pages
const FACT_PAGES = ['about_product', 'specifications', 'architecture', 'comparison', 'product_faq', 'release_notes'];
test('the fact pages exist in every language, are dated, name their sources and link each other', () => {
  for (const locale of LOCALE_CODES) {
    for (const id of FACT_PAGES) {
      const r = INDEXABLE.find((x: any) => x.id === id && x.locale === locale);
      expect(r, `${id} ${locale}`).toBeTruthy();
      const m = main(html(r!.path));
      expect(m, `${r!.path}: checked date`).toMatch(/2026/);
      expect(m, `${r!.path}: source link`).toContain('https://github.com/atonota/corecore');
      for (const other of FACT_PAGES.filter((x) => x !== id)) {
        const target = INDEXABLE.find((x: any) => x.id === other && x.locale === locale)!;
        expect(m, `${r!.path} -> ${other}`).toContain(`href="${target.path}"`);
      }
    }
  }
});

test('llms.txt lists the fact pages with their Markdown copies', () => {
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  for (const r of INDEXABLE.filter((x: any) => FACT_PAGES.includes(x.id))) {
    expect(llms, r.path).toContain(`${SITE_URL}${r.path}`);
    expect(existsSync(join(DIST, `${r.path.slice(SITE_BASE.length + 1)}.md`)), `${r.path}.md`).toBe(true);
  }
});
