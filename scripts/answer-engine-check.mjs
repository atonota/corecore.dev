// Answer-engine check of the built site (owner's brief of 26 December 2026). Runs in the build job after
// the findability check of the bulunabilirlik package and stops the deploy when it fails. It checks what
// the package cannot know about this site:
// - no sample record (demo: true) is built and no sample section is rendered;
// - sitemap lastmod, DCTERMS.modified and JSON-LD dateModified are one date;
// - every typed JSON-LD node has its required properties, and offers repeat only prices shown on the page;
// - the fact pages exist in every language, name their sources, link each other and are listed in llms.txt.
// Usage: node scripts/answer-engine-check.mjs [dist]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { applyContactState, fillTokens } from '../src/loaders/yaml-records.mjs';
import { allRoutes } from '../src/lib/site-data.mjs';
import { LOCALE_CODES } from '../src/lib/registry.mjs';
import { SITE_BASE, SITE_URL } from '../src/site.config.mjs';

const DIST = process.argv[2] ?? process.env.OUT_DIR ?? 'dist';
const COLLECTIONS = ['pages', 'products', 'features', 'services', 'solutions', 'customer_stories', 'resources', 'jobs'];
export const FACT_PAGES = ['about_product', 'specifications', 'architecture', 'comparison', 'product_faq', 'release_notes'];
export const REQUIRED = {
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

const records = Object.fromEntries(
  COLLECTIONS.map((name) => {
    const dir = join('src', 'content', name);
    return [name, readdirSync(dir).filter((f) => f.endsWith('.yaml')).map((f) => applyContactState(fillTokens(parse(readFileSync(join(dir, f), 'utf8')), f)))];
  }),
);
const routes = allRoutes(records);
const indexable = routes.filter((r) => r.indexable);
const fileOf = (path) => join(DIST, `${path.slice(SITE_BASE.length + 1)}.html`);
const html = (path) => readFileSync(fileOf(path), 'utf8');
const mainOf = (doc) => doc.match(/<main[\s\S]*?<\/main>/)?.[0] ?? '';
const words = (s) => s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean);
const graphOf = (doc) => [...doc.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1])['@graph'] ?? [JSON.parse(m[1])]);
const nodesOf = (n, out = []) => {
  if (Array.isArray(n)) n.forEach((x) => nodesOf(x, out));
  else if (n && typeof n === 'object') {
    if (n['@type']) out.push(n);
    Object.values(n).forEach((v) => nodesOf(v, out));
  }
  return out;
};

const problems = [];
// Sample content.
for (const r of routes.filter((x) => x.record.demo)) problems.push(`${r.path}: sample record is built`);
for (const r of routes) {
  for (const s of (r.record.sections ?? []).filter((x) => x.demo)) {
    if (new RegExp(`<section[^>]*\\sid="${s.id}"`).test(html(r.path))) problems.push(`${r.path}#${s.id}: sample section is rendered`);
  }
}
// Dates and structured data.
const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const lastmod = new Map([...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
for (const r of indexable) {
  const doc = html(r.path);
  const dc = doc.match(/<meta name="DCTERMS\.modified" content="([^"]+)"/)?.[1];
  let nodes = [];
  try {
    nodes = nodesOf(graphOf(doc));
  } catch {
    problems.push(`${r.path}: JSON-LD does not parse`);
    continue;
  }
  const page = nodes.find((n) => n['@id']?.endsWith('#webpage'));
  if (page?.dateModified !== dc) problems.push(`${r.path}: JSON-LD dateModified ${page?.dateModified}, DCTERMS.modified ${dc}`);
  if (lastmod.get(`${SITE_URL}${r.path}`) !== dc) problems.push(`${r.path}: sitemap lastmod ${lastmod.get(`${SITE_URL}${r.path}`)}, DCTERMS.modified ${dc}`);
  for (const n of nodes) {
    for (const t of [n['@type']].flat()) {
      for (const key of REQUIRED[t] ?? []) if (n[key] === undefined || n[key] === '' || (Array.isArray(n[key]) && !n[key].length)) problems.push(`${r.path}: ${t} without ${key}`);
    }
  }
  const text = words(mainOf(doc)).join(' ');
  if (!/<h1[\s>]/.test(mainOf(doc)) || words(mainOf(doc)).length < 60) problems.push(`${r.path}: main content is thin in the HTML`);
  for (const o of nodes.filter((n) => n['@type'] === 'Offer')) {
    const shown = new Intl.NumberFormat(r.locale, { maximumFractionDigits: 0 }).format(Number(o.price));
    if (Number(o.price) > 0 && !text.includes(shown)) problems.push(`${r.path}: offer price ${o.price} is not shown on the page`);
  }
}
// Fact pages.
const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
for (const locale of LOCALE_CODES) {
  for (const id of FACT_PAGES) {
    const r = indexable.find((x) => x.id === id && x.locale === locale);
    if (!r) {
      problems.push(`fact page ${id} is missing in ${locale}`);
      continue;
    }
    const m = mainOf(html(r.path));
    if (!m.includes('https://github.com/atonota/')) problems.push(`${r.path}: no source link to the public repositories`);
    for (const other of FACT_PAGES.filter((x) => x !== id)) {
      const target = indexable.find((x) => x.id === other && x.locale === locale);
      if (target && !m.includes(`href="${target.path}"`)) problems.push(`${r.path}: no link to ${other}`);
    }
    if (!llms.includes(`${SITE_URL}${r.path}`)) problems.push(`${r.path}: not listed in llms.txt`);
    if (!existsSync(join(DIST, `${r.path.slice(SITE_BASE.length + 1)}.md`))) problems.push(`${r.path}: no Markdown copy`);
  }
}

if (problems.length) {
  console.error(`Answer-engine check failed: ${problems.length} problem(s).`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`Answer-engine check passed: ${indexable.length} pages, ${FACT_PAGES.length} fact pages in ${LOCALE_CODES.length} languages.`);
