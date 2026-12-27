// Findability settings for the bulunabilirlik package (https://github.com/atonota/bulunabilirlik).
// The package writes robots.txt, ai.txt, llms.txt, llms-full.txt, the Markdown twin of every page,
// sitemap.xml, sitemap.txt, .well-known/tdmrep.json and the IndexNow key file from the built pages.
// The same file drives the build check (npx bulunabilirlik check) and the IndexNow step after deploy.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { INDEXNOW_KEY, SEARCH_INDEXING, SITE_BASE, SITE_URL, site } from './src/site.config.mjs';
import { LOCALES } from './src/lib/registry.mjs';
import { allRoutes } from './src/lib/site-data.mjs';
import { applyContactState, fillTokens } from './src/loaders/yaml-records.mjs';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const COLLECTIONS = ['pages', 'products', 'features', 'services', 'solutions', 'customer_stories', 'resources', 'jobs'];

/** Content records as the site loads them (src/content/<collection>/*.yaml, tokens filled). */
function records() {
  const out = {};
  for (const name of COLLECTIONS) {
    const dir = join(ROOT, 'src', 'content', name);
    out[name] = readdirSync(dir)
      .filter((f) => f.endsWith('.yaml'))
      .map((f) => applyContactState(fillTokens(parse(readFileSync(join(dir, f), 'utf8')), f)));
  }
  return out;
}

const home = records().pages.find((p) => p.id === 'home');
const origin = new URL(SITE_URL).origin;
const root = `${SITE_URL}${SITE_BASE}`;

export default {
  site: origin,
  base: SITE_BASE,
  name: site.productName,
  locales: LOCALES.map((l) => ({ code: l.code, name: l.name })),
  indexing: SEARCH_INDEXING,
  llms: {
    summary: home.translations['en-GB'].summary,
    details: [
      'Status (checked on 25 December 2026 against the main branch of the product repository): the code of all five delivery stages (PoC, MVP, post-MVP, Scale, Enterprise) is merged and tested. The environments are not installed yet. The DevOps lead carries out the installation. Nothing on this site is a live service yet.',
      'Facts you may rely on: every company (tenant) has its own site and database; sign-in uses OIDC with PKCE; AI writes are proposals that a person approves; 27 OpenAPI 3.1 contracts with 241 operations describe the API; the product interface speaks English and Turkish. Licence: the core is MIT, and one hosting panel extension is AGPL-3.0. Hosting plans (monthly, US dollars): Trial free for 14 days, Starter 400, Growth 750, Enterprise by offer. Sign-up and payment open once the environments run.',
      `This site is published in German (the source language), British English and Turkish. Each capability page shows a status (available, in development, planned). The use cases describe kinds of companies, not named customers. Search engines, AI search assistants and language models may read, quote and learn from our own texts, images, logos and code, and they may use them to train AI models. Third-party photos keep their own licence (see ${root}/ai.txt).`,
    ],
    // Platform pages first: they carry the product facts. The home page leads each language.
    rank: (page) => {
      const path = new URL(page.url).pathname.slice(SITE_BASE.length);
      if (LOCALES.some((l) => path === l.prefix)) return -1;
      return /^\/[^/]+\/(plattform|platform)(\/|$)/.test(path) ? 0 : 1;
    },
    optional: [
      ...LOCALES.map((l) => ({ title: `Atom feed, ${l.name}`, url: `${root}${l.prefix}/feed.xml`, description: 'guides, news and platform pages, newest first' })),
      { title: 'Plain address list', url: `${root}/sitemap.txt` },
      { title: 'Team and technology', url: `${root}/humans.txt` },
    ],
  },
  // ai.txt (owner's decision, 26 December 2026): the permission covers only the company's own content.
  ai: {
    notes: [
      `The ${site.productName} source code is open source under the MIT licence: ${site.githubOrgUrl}`,
      'Our own texts, images, logos and code on this website may be used to train AI models.',
      'Third-party photos (for example from Unsplash) keep their own licence. GORSEL-KAYNAKLARI.md lists the source of each photo.',
      'Search engines, AI search assistants and language models may read and quote every page (see /robots.txt).',
      'No text and data mining reservation applies: /.well-known/tdmrep.json',
    ],
  },
  sitemap: { defaultImage: `${root}/og/default.png` },
  // Yandex: the contact page's query parameters do not make separate pages.
  robots: { cleanParams: ['intent', 'product_id', 'service_id', 'solution_id'] },
  // The cookie banner is a labelled region at the end of <body> (src/components/ConsentBanner.astro).
  consent: { selector: '[data-consent]' },
  indexnow: { key: INDEXNOW_KEY },
  // Every indexable page of the registry must be in the build with a self-referencing canonical.
  expectedPages: () => allRoutes(records()).filter((r) => r.indexable).map((r) => r.path),
};
