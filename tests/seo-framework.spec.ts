// Findability framework (owner's order, 25 December 2026): search engines and AI answer engines must
// find, read and understand every page. These checks read the built site (dist) and fail the build
// pipeline when one rule breaks. The rules are explained in SEO-CERCEVESI.md.
import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SITE_URL, SITE_BASE } from '../src/site.config.mjs';
import { LOCALES } from '../src/lib/registry.mjs';
import { ROUTES, RECORDS } from './site';

const DIST = 'dist';
const SITE = `${SITE_URL}${SITE_BASE}`;
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
const fileOf = (path: string) => join(DIST, `${path.slice(SITE_BASE.length + 1)}.html`);
const html = (path: string) => readFileSync(fileOf(path), 'utf8');
const INDEXABLE = ROUTES.filter((r: any) => r.indexable);
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const headOf = (doc: string) => doc.slice(doc.indexOf('<head>') + 6, doc.indexOf('</head>'));

test('the head holds only elements that belong there, so no crawler closes it early', () => {
  const allowed = new Set(['title', 'meta', 'link', 'script', 'style', 'base', 'noscript', 'template']);
  const problems: string[] = [];
  for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
    const head = headOf(readFileSync(file, 'utf8'))
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<style[\s\S]*?<\/style>/g, '')
      .replace(/<template[\s\S]*?<\/template>/g, '')
      .replace(/<noscript[\s\S]*?<\/noscript>/g, '');
    for (const m of head.matchAll(/<([a-z][a-z0-9-]*)\b/g)) if (!allowed.has(m[1])) problems.push(`${relative(DIST, file)}: <${m[1]}> in head`);
  }
  expect(problems).toEqual([]);
});

test('indexable pages say index and follow, with full snippets and large image previews', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const robots = html(r.path).match(/<meta name="robots" content="([^"]+)">/)?.[1] ?? '';
    for (const part of ['index', 'follow', 'max-snippet:-1', 'max-image-preview:large']) if (!robots.split(/,\s*/).includes(part)) problems.push(`${r.path}: robots "${robots}" lacks ${part}`);
  }
  expect(INDEXABLE.length).toBeGreaterThan(150);
  expect(problems).toEqual([]);
});

test('canonical, og:url and the JSON-LD page address are one and the same', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const doc = html(r.path);
    const canonical = attr(doc.match(/<link rel="canonical"[^>]*>/)?.[0] ?? '', 'href');
    const og = attr(doc.match(/<meta property="og:url"[^>]*>/)?.[0] ?? '', 'content');
    const expected = `${SITE_URL}${r.path}`;
    if (canonical !== expected) problems.push(`${r.path}: canonical ${canonical}`);
    if (og !== expected) problems.push(`${r.path}: og:url ${og}`);
    const graph = JSON.parse(doc.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}')['@graph'] ?? [];
    const page = graph.find((n: any) => n['@id'] === `${expected}#webpage`);
    if (!page) problems.push(`${r.path}: no WebPage node with the canonical address`);
    else if (page.inLanguage !== r.locale) problems.push(`${r.path}: WebPage inLanguage ${page.inLanguage}`);
  }
  expect(problems).toEqual([]);
});

test('one organisation entity everywhere, linked to its public profiles', () => {
  const ids = new Set<string>();
  for (const r of INDEXABLE) {
    const graph = JSON.parse(html(r.path).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}')['@graph'] ?? [];
    const org = graph.find((n: any) => n['@type'] === 'Organization');
    ids.add(`${org?.['@id']} ${(org?.sameAs ?? []).join(',')}`);
  }
  expect([...ids]).toEqual([`${SITE}/#organization https://github.com/atonota,https://www.linkedin.com/company/atonota/,https://www.youtube.com/@atonota`]);
});

test('meta descriptions are unique within each language and 70 to 160 characters long', () => {
  const problems: string[] = [];
  for (const { code } of LOCALES) {
    const seen = new Map<string, string>();
    for (const r of INDEXABLE.filter((x: any) => x.locale === code)) {
      const d = html(r.path).match(/<meta name="description" content="([^"]*)">/)?.[1] ?? '';
      if (d.length < 70 || d.length > 160) problems.push(`${r.path}: description is ${d.length} characters`);
      if (seen.has(d)) problems.push(`${r.path}: same description as ${seen.get(d)}`);
      seen.set(d, r.path);
    }
  }
  expect(problems).toEqual([]);
});

test('no tags that search engines ignore: keywords, rel next and prev', () => {
  for (const file of walk(DIST).filter((f) => f.endsWith('.html'))) {
    const head = headOf(readFileSync(file, 'utf8'));
    expect(head, relative(DIST, file)).not.toMatch(/<meta name="keywords"|rel="(next|prev)"/);
  }
});

test('hreflang links are reciprocal: every language version names all the others and itself', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const links = [...html(r.path).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
    const self = links.find(([l]) => l === r.locale);
    if (!self || self[1] !== `${SITE_URL}${r.path}`) problems.push(`${r.path}: no self hreflang`);
    for (const [lang, href] of links) {
      if (lang === 'x-default') continue;
      const other = INDEXABLE.find((x: any) => `${SITE_URL}${x.path}` === href);
      if (!other) { problems.push(`${r.path}: hreflang ${lang} points to an unknown page`); continue; }
      const back = [...html(other.path).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].some((m) => m[2] === `${SITE_URL}${r.path}`);
      if (!back) problems.push(`${r.path}: ${other.path} does not link back`);
    }
  }
  expect(problems).toEqual([]);
});

test('no orphan pages: every indexable page is linked from another page with a real <a href>', () => {
  const linked = new Set<string>();
  for (const r of INDEXABLE) {
    const body = html(r.path).split('<body')[1] ?? '';
    for (const m of body.matchAll(/<a\b[^>]*\shref="([^"#?]+)[^"]*"/g)) if (m[1] !== r.path) linked.add(m[1]);
  }
  const orphans = INDEXABLE.filter((r: any) => r.id !== 'home' && !linked.has(r.path)).map((r: any) => r.path);
  expect(orphans).toEqual([]);
});

test('every platform feature page is linked from the platform page and from at least two other pages', () => {
  const features = INDEXABLE.filter((r: any) => r.collection === 'features');
  expect(features.length).toBeGreaterThanOrEqual(3 * 11);
  for (const f of features) {
    const listing = INDEXABLE.find((r: any) => r.id === 'platform' && r.locale === f.locale);
    expect(html(listing.path), `${f.path} on the platform page`).toContain(`href="${f.path}"`);
    const from = INDEXABLE.filter((r: any) => r.path !== f.path && html(r.path).includes(`href="${f.path}"`));
    expect(from.length, `${f.path}: linked from ${from.length} pages`).toBeGreaterThanOrEqual(3);
  }
});

test('one h1 per page and no skipped heading levels inside the main content', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const main = html(r.path).match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
    const levels = [...main.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
    if (levels.filter((l) => l === 1).length !== 1) problems.push(`${r.path}: ${levels.filter((l) => l === 1).length} h1`);
    for (let i = 1; i < levels.length; i++) if (levels[i] > levels[i - 1] + 1) problems.push(`${r.path}: h${levels[i - 1]} then h${levels[i]}`);
  }
  expect(problems).toEqual([]);
});

test('every page stays far below the crawler size limit (200 KB of HTML)', () => {
  for (const r of INDEXABLE) expect(statSync(fileOf(r.path)).size, r.path).toBeLessThan(200 * 1024);
});

test('banner, overlays and footer notes are kept out of snippets and AI answers (data-nosnippet)', () => {
  const doc = html(INDEXABLE.find((r: any) => r.id === 'home').path);
  for (const marker of ['class="consent', 'class="sheet', 'class="footer-notes']) {
    const tag = doc.match(new RegExp(`<[a-z]+[^>]*${marker}[^>]*>`))?.[0] ?? '';
    expect(tag, marker).toContain('data-nosnippet');
  }
});

test('each language has an Atom feed of guides, news and platform pages, announced in every head', () => {
  for (const { code, prefix } of LOCALES) {
    const file = join(DIST, prefix.slice(1), 'feed.xml');
    expect(existsSync(file), file).toBe(true);
    const xml = readFileSync(file, 'utf8');
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="utf-8"\?>\s*<feed xmlns="http:\/\/www.w3.org\/2005\/Atom" xml:lang="/);
    const entries = [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map((m) => m[0]);
    const expected = INDEXABLE.filter((r: any) => r.locale === code && (r.collection === 'resources' || r.collection === 'features'));
    expect(entries.length).toBe(expected.length);
    for (const e of entries) expect(e).toMatch(/<id>https:[^<]+<\/id>[\s\S]*<updated>\d{4}-\d{2}-\d{2}T00:00:00Z<\/updated>/);
    const home = html(INDEXABLE.find((r: any) => r.id === 'home' && r.locale === code).path);
    expect(home).toContain(`<link rel="alternate" type="application/atom+xml" href="${SITE}${prefix}/feed.xml"`);
  }
});

test('llms.txt leads with the platform, lists every feature page and makes no stale claim', () => {
  const txt = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  for (const f of INDEXABLE.filter((r: any) => r.collection === 'features')) expect(txt).toContain(`(${SITE_URL}${f.path})`);
  expect(txt).not.toMatch(/sample content|MIT-licensed\./);
  expect(txt).toContain('AGPL-3.0');
  expect(txt).toMatch(/not installed yet/);
});

test('dates match: visible update date, JSON-LD dateModified and DCTERMS.modified', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE.filter((x: any) => x.collection === 'features' || x.collection === 'resources')) {
    const doc = html(r.path);
    const dc = attr(doc.match(/<meta name="DCTERMS\.modified"[^>]*>/)?.[0] ?? '', 'content');
    const graph = JSON.parse(doc.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}')['@graph'] ?? [];
    const page = graph.find((n: any) => n['@id']?.endsWith('#webpage'));
    const visible = doc.match(/<p class="detail-meta">[\s\S]*?<\/p>/)?.[0] ?? '';
    if (page?.dateModified !== dc) problems.push(`${r.path}: JSON-LD ${page?.dateModified} vs DC ${dc}`);
    if (!visible.includes(`datetime="${dc}"`)) problems.push(`${r.path}: visible date is not ${dc}`);
  }
  expect(problems).toEqual([]);
});

test('no published page shows demo-looking status text', () => {
  const stale = /henüz canlı değil|not live yet|noch nicht live|Pilotbetrieb|pilot boyunca|in pilot/i;
  const hits = INDEXABLE.filter((r: any) => stale.test((html(r.path).match(/<main[\s\S]*?<\/main>/)?.[0] ?? '').replace(/<[^>]+>/g, ' '))).map((r: any) => r.path);
  expect(hits).toEqual([]);
});

// Sample records (demo: true) are no longer built at all (owner's decision, 26 December 2026): see
// tests/answer-engine.spec.ts. Their addresses are absent from the build, the sitemap and llms.txt.
test('sample records (demo: true) have no page, no sitemap entry and no llms.txt line', () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  expect(ROUTES.filter((r: any) => r.record.demo)).toEqual([]);
  for (const slug of ['unternehmen/hinweisgebersystem', 'company/speak-up', 'unternehmen/lieferanten', 'company/suppliers']) {
    expect(sitemap, slug).not.toContain(`/${slug}</loc>`);
    expect(llms, slug).not.toContain(`/${slug})`);
  }
});

// Target markets (26 December 2026): the USA, Canada and Australia read English, Switzerland and
// Austria German. A language-only hreflang ("en", "de", "tr") next to the regional one lets search
// engines serve the right version there too.
test('every language version also carries a language-only hreflang to the same address', () => {
  const problems: string[] = [];
  for (const r of INDEXABLE) {
    const links = [...html(r.path).matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
    for (const [lang, href] of links.filter(([l]) => /^[a-z]{2}-[A-Z]{2}$/.test(l))) {
      const short = lang.slice(0, 2);
      if (!links.some(([l, h]) => l === short && h === href)) problems.push(`${r.path}: no hreflang ${short} for ${href}`);
    }
  }
  expect(problems).toEqual([]);
});

test('records used by the framework exist', () => {
  expect(RECORDS.pages.find((p: any) => p.id === 'platform')).toBeTruthy();
});
