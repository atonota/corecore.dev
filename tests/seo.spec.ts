// Search engine, social and archive metadata in the built site (YAYIN.md, Phase B).
// Static checks over every built page; the network spec checks that no request leaves the site.
import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SITE_BASE, SITE_URL, SEARCH_INDEXING } from '../src/site.config.mjs';
import { ROUTES, rel } from './helpers';

const DIST = 'dist';
const ORIGIN = `${SITE_URL}${SITE_BASE}`;
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
const pageFile = (path: string) => join(DIST, `${rel(path)}.html`);
const meta = (html: string, attr: 'name' | 'property', key: string) =>
  [...html.matchAll(new RegExp(`<meta ${attr}="${key.replace(/[.:]/g, '\\$&')}" content="([^"]*)"`, 'g'))].map((m) => m[1]);
const graphOf = (html: string) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  return blocks.flatMap((b) => b['@graph'] ?? [b]);
};
const distFile = (url: string) => join(DIST, decodeURIComponent(new URL(url).pathname.slice(SITE_BASE.length)));

test('every built page has title, description, Open Graph, X card, Dublin Core, theme colour and icons', () => {
  const problems: string[] = [];
  const pages = walk(DIST).filter((f) => f.endsWith('.html'));
  for (const file of pages) {
    const html = readFileSync(file, 'utf8');
    const where = relative(DIST, file);
    if (!/<title>[^<]{5,}<\/title>/.test(html)) problems.push(`${where}: title`);
    for (const key of ['description', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt', 'DC.title', 'DC.description', 'DC.creator', 'DC.publisher', 'DC.subject', 'DC.date', 'DC.type', 'DC.format', 'DC.identifier', 'DC.language', 'DC.rights', 'DCTERMS.modified']) {
      if (!meta(html, 'name', key)[0]) problems.push(`${where}: meta ${key}`);
    }
    for (const key of ['og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'og:image:width', 'og:image:height', 'og:locale', 'og:site_name']) {
      if (!meta(html, 'property', key)[0]) problems.push(`${where}: og ${key}`);
    }
    if (!html.includes('<link rel="schema.DC" href="http://purl.org/dc/elements/1.1/">')) problems.push(`${where}: schema.DC link`);
    if ((html.match(/<meta name="theme-color" media="\(prefers-color-scheme: (light|dark)\)" content="#[0-9a-f]{6}">/g) ?? []).length !== 2) problems.push(`${where}: theme-color light and dark`);
    if (!html.includes(`<link rel="manifest" href="${SITE_BASE}/site.webmanifest">`)) problems.push(`${where}: manifest link`);
    if (!html.includes('rel="apple-touch-icon"')) problems.push(`${where}: apple-touch-icon`);
    if (!html.includes(`<link rel="author" href="${SITE_BASE}/humans.txt">`)) problems.push(`${where}: humans.txt link`);
    // AI systems may read, quote and learn from the site: no TDM reservation and no noai tags.
    if (/<meta name="tdm-reservation"/.test(html)) problems.push(`${where}: tdm-reservation meta`);
    if (/<meta name="(robots|googlebot)" content="[^"]*\bno(image)?ai\b/.test(html)) problems.push(`${where}: noai meta`);
    if (/not be used to train|nicht zum Training|eğitiminde kullanılamaz/.test(html)) problems.push(`${where}: text forbids AI training`);
    if (meta(html, 'name', 'DC.language')[0] !== html.match(/<html lang="([^"]+)"/)?.[1]) problems.push(`${where}: DC.language differs from lang`);
    const image = meta(html, 'property', 'og:image')[0];
    if (image && (!image.startsWith(`${ORIGIN}/`) || !existsSync(distFile(image)))) problems.push(`${where}: og:image ${image} is not a built file of this site`);
    if (meta(html, 'property', 'og:image:width')[0] !== '1200' || meta(html, 'property', 'og:image:height')[0] !== '630') problems.push(`${where}: og:image size`);
    // Links that open a new tab keep the opener and referrer away; no paid or user links exist.
    for (const a of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) if (!/rel="[^"]*noopener[^"]*noreferrer|rel="[^"]*noreferrer[^"]*noopener/.test(a[0])) problems.push(`${where}: target=_blank without noopener noreferrer`);
  }
  expect(pages.length).toBeGreaterThan(150);
  expect(problems.slice(0, 30)).toEqual([]);
});

test('every og:image is 1200 x 630 and small enough to share', async () => {
  const seen = new Set<string>();
  for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
    const image = meta(readFileSync(file, 'utf8'), 'property', 'og:image')[0];
    if (image) seen.add(image);
  }
  const sharp = (await import('sharp')).default;
  for (const url of seen) {
    const info = await sharp(distFile(url)).metadata();
    expect([info.width, info.height], url).toEqual([1200, 630]);
    expect(statSync(distFile(url)).size, url).toBeLessThanOrEqual(250 * 1024);
  }
  expect(seen.size).toBeGreaterThan(40);
});

test('titles are unique within each language', () => {
  const byLocale = new Map<string, Map<string, string>>();
  const dupes: string[] = [];
  for (const r of ROUTES) {
    const html = readFileSync(pageFile(r.path), 'utf8');
    const title = html.match(/<title>([^<]+)<\/title>/)![1];
    const seen = byLocale.get(r.locale) ?? new Map();
    if (seen.has(title)) dupes.push(`${r.path} and ${seen.get(title)}: ${title}`);
    seen.set(title, r.path);
    byLocale.set(r.locale, seen);
  }
  expect(dupes).toEqual([]);
});

const TYPE: Record<string, (r: any) => string | null> = {
  products: () => 'SoftwareApplication',
  services: () => 'Service',
  customer_stories: () => 'Article',
  // Google's rules: job posting data only for real openings; sample (demo) ads carry none.
  jobs: (r) => (r.record.demo ? null : 'JobPosting'),
  resources: (r) => (r.record.kind === 'news' ? 'NewsArticle' : r.record.kind === 'event' ? 'Event' : 'Article'),
  solutions: () => null,
  features: () => 'TechArticle',
};

test('schema.org: every published page has a valid graph with the type of what it shows', () => {
  const problems: string[] = [];
  for (const r of ROUTES) {
    const html = readFileSync(pageFile(r.path), 'utf8');
    let graph: any[];
    try {
      graph = graphOf(html);
    } catch (e) {
      problems.push(`${r.path}: JSON-LD does not parse`);
      continue;
    }
    const types = graph.map((n) => n['@type']);
    const page = graph.find((n) => ['WebPage', 'AboutPage', 'ContactPage', 'CollectionPage'].includes(n['@type']));
    const org = graph.find((n) => n['@type'] === 'Organization');
    if (!org?.name || !org.logo?.url || !org.url) problems.push(`${r.path}: Organization`);
    if (!graph.find((n) => n['@type'] === 'WebSite')?.url) problems.push(`${r.path}: WebSite`);
    if (!page || page.url !== `${ORIGIN}${r.path.slice(SITE_BASE.length)}` || page.inLanguage !== r.locale || !page.name || !page.description) problems.push(`${r.path}: WebPage`);
    if (r.kind === 'page' && r.id === 'company' && page?.['@type'] !== 'AboutPage') problems.push(`${r.path}: AboutPage`);
    if (r.kind === 'page' && r.id === 'contact' && page?.['@type'] !== 'ContactPage') problems.push(`${r.path}: ContactPage`);
    if (!(r.kind === 'page' && r.id === 'home')) {
      const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList');
      if (!crumbs || crumbs.itemListElement.length < 2 || crumbs.itemListElement.some((i: any) => !i.item?.startsWith(ORIGIN))) problems.push(`${r.path}: BreadcrumbList`);
    }
    if (r.collection === 'jobs' && r.record.demo && types.includes('JobPosting')) problems.push(`${r.path}: JobPosting on a sample job ad`);
    const desc = html.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? '';
    if (desc.length > 160 + 10) problems.push(`${r.path}: description ${desc.length} characters`);
    if (r.kind === 'detail') {
      const want = TYPE[r.collection](r);
      const node = want ? graph.find((n) => n['@type'] === want) : null;
      if (want && !node) problems.push(`${r.path}: ${want} missing`);
      if (want === 'JobPosting' && node && (!node.title || !node.description || !node.datePosted || !node.hiringOrganization)) problems.push(`${r.path}: JobPosting fields`);
      if (want === 'NewsArticle' && (!node.headline || !node.datePublished || !node.publisher)) problems.push(`${r.path}: NewsArticle fields`);
      if (want === 'Event' && !node.startDate) problems.push(`${r.path}: Event startDate`);
    }
    const tr = r.record.translations[r.locale];
    const hasFaq = (tr.faq ?? []).length > 0 || (r.record.sections ?? []).some((s: any) => s.type === 'faq');
    const faq = graph.find((n) => n['@type'] === 'FAQPage');
    if (hasFaq && !(faq?.mainEntity?.length > 0 && faq.mainEntity.every((q: any) => q.name && q.acceptedAnswer?.text))) problems.push(`${r.path}: FAQPage`);
    if (!hasFaq && faq) problems.push(`${r.path}: FAQPage without a visible FAQ`);
    // Invented testimonials never become ratings or reviews.
    if (/"@type":"(AggregateRating|Review|Rating)"/.test(html)) problems.push(`${r.path}: rating or review markup`);
    if (types.length < 3) problems.push(`${r.path}: graph too small`);
    // AI answers and snippets may quote the pages: no snippet limit on the page. Only the consent
    // banner, the table sheet and the footer notes carry data-nosnippet (tests/seo-framework.spec.ts).
    if (/max-snippet:(?!-1)|<meta[^>]+content="[^"]*\bnosnippet/.test(html)) problems.push(`${r.path}: snippet limit`);
  }
  expect(problems.slice(0, 30)).toEqual([]);
});

test('llms.txt lists every published page; llms-full.txt carries the text of each one', async ({ request }) => {
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  const full = readFileSync(join(DIST, 'llms-full.txt'), 'utf8');
  expect(llms).toMatch(/^# \S+/);
  expect(llms).toMatch(/^> .+/m);
  const missing = ROUTES.filter((r) => r.indexable).map((r) => `${ORIGIN}${r.path.slice(SITE_BASE.length)}`).filter((u) => !llms.includes(`](${u})`) || !full.includes(`URL: ${u}\n`));
  expect(missing).toEqual([]);
  expect(full.length).toBeGreaterThan(100_000);
});

test('the web app manifest parses and its icons exist', () => {
  const manifest = JSON.parse(readFileSync(join(DIST, 'site.webmanifest'), 'utf8'));
  expect(manifest.name).toBeTruthy();
  expect(manifest.start_url).toBe(`${SITE_BASE}/de`);
  for (const icon of manifest.icons) expect(existsSync(join(DIST, icon.src.slice(SITE_BASE.length))), icon.src).toBe(true);
});

test('the sitemap gives every address a lastmod date', () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const urls = sitemap.match(/<url>/g)!.length;
  expect(sitemap.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)!.length).toBe(urls);
});

test('noindex stays on every page while the indexing switch is off', () => {
  test.skip(SEARCH_INDEXING, 'indexing is switched on');
  for (const r of ROUTES) expect(readFileSync(pageFile(r.path), 'utf8')).toContain('<meta name="robots" content="noindex, nofollow">');
});

test('guides, news and platform pages show their publisher and the update date, as the structured data says', () => {
  for (const r of ROUTES.filter((x) => x.collection === 'resources' || x.collection === 'features')) {
    const html = readFileSync(pageFile(r.path), 'utf8');
    const metaBlock = html.match(/<p class="detail-meta">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(metaBlock, r.path).toMatch(/<time datetime="\d{4}-\d{2}-\d{2}">/);
    expect((metaBlock.match(/<span>/g) ?? []).length, r.path).toBeGreaterThanOrEqual(2);
    expect(html, r.path).toContain('<meta property="article:modified_time"');
  }
});

test('the sitemap lists the photo of every page that has one', () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const withPhoto = ROUTES.filter((r) => r.indexable && r.record.image).length;
  expect((sitemap.match(/<image:image><image:loc>https:\/\/[^<]+\.jpg<\/image:loc><\/image:image>/g) ?? []).length).toBe(withPhoto);
});

test('machine files: ai.txt, tdmrep.json, humans.txt and sitemap.txt', () => {
  const ai = readFileSync(join(DIST, 'ai.txt'), 'utf8');
  expect(ai).toMatch(/^User-Agent: \*$/m);
  expect(ai).toMatch(/^Allow: \/$/m);
  expect(ai).not.toMatch(/^Disallow:/m);
  expect(ai).toMatch(/may be used to train AI models/);
  // The permission covers only what the company owns. Third-party stock photos keep their own licence.
  expect(ai).toMatch(/^# Third-party photos .*keep their own licence/m);
  const tdm = JSON.parse(readFileSync(join(DIST, '.well-known', 'tdmrep.json'), 'utf8'));
  expect(tdm[0]['tdm-reservation']).toBe(0);
  expect(tdm[0]['tdm-policy']).toBeUndefined();
  expect(tdm[0].location).toBe(`${SITE_BASE}/*`);
  const humans = readFileSync(join(DIST, 'humans.txt'), 'utf8');
  for (const part of ['/* TEAM */', '/* THANKS */', '/* SITE */', 'GORSEL-KAYNAKLARI.md', 'WCAG 2.2 AA']) expect(humans).toContain(part);
  expect(humans).not.toMatch(/not licensed for AI/);
  expect(humans).toContain('Third-party photos keep their own licence.');
  expect(readFileSync(join(DIST, 'llms.txt'), 'utf8')).toContain('Third-party photos keep their own licence');
  expect(readFileSync(join(DIST, 'llms.txt'), 'utf8')).not.toMatch(/not licensed for AI/);
  const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(readFileSync(join(DIST, 'sitemap.txt'), 'utf8').trim().split('\n')).toEqual(locs);
  expect(existsSync(join(DIST, 'ads.txt'))).toBe(false);
});
