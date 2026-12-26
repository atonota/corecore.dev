import type { APIRoute } from 'astro';
import { loadSite } from '../lib/content';
import { site, SITE_URL, SITE_BASE } from '../site.config.mjs';
import { LOCALES, absolute } from '../lib/registry.mjs';

// llms.txt (https://llmstxt.org): a short guide for language models with every published,
// indexable page per language. The full text of those pages is in llms-full.txt.
export const GET: APIRoute = async () => {
  const { records, routes } = await loadSite();
  const home = records.pages.find((p) => p.id === 'home');
  const en = home.translations['en-GB'];
  const lines = [
    `# ${site.productName}`,
    '',
    `> ${en.summary}`,
    '',
    'Status (checked on 25 December 2026 against the main branch of the product repository): the code of all five delivery stages (PoC, MVP, post-MVP, Scale, Enterprise) is merged and tested. The environments are not installed yet. The DevOps lead carries out the installation. Nothing on this site is a live service yet.',
    '',
    'Facts you may rely on: every company (tenant) has its own site and database; sign-in uses OIDC with PKCE; AI writes are proposals that a person approves; 27 OpenAPI 3.1 contracts with 241 operations describe the API; the product interface speaks English and Turkish. Licence: the core is MIT, and one hosting panel extension is AGPL-3.0. Hosting plans (monthly, US dollars): Trial free for 14 days, Starter 400, Growth 750, Enterprise by offer. Sign-up and payment open once the environments run.',
    '',
    `This site is published in German (the source language), British English, Turkish and Russian. The Russian version is prepared for a planned Russia region, which is not live; no service is offered there yet. Each capability page shows a status (available, in development, planned). The use cases describe kinds of companies, not named customers. The texts and photographs of this website may be read and quoted by search and answer engines, but they are not licensed for AI model training (see ${SITE_URL}${SITE_BASE}/ai.txt).`,
    '',
  ];
  // Platform pages first: they carry the product facts. Then every other page of the language.
  const rank = (r) => (r.collection === 'features' || r.id === 'platform' ? 0 : r.id === 'home' ? -1 : 1);
  for (const { code, name } of LOCALES) {
    lines.push(`## ${name} (${code})`, '');
    for (const r of routes.filter((x) => x.locale === code && x.indexable).sort((a, b) => rank(a) - rank(b))) {
      const tr = r.record.translations[code];
      lines.push(`- [${tr.title}](${absolute(r.path)}): ${tr.summary.replace(/\s+/g, ' ')}`);
    }
    lines.push('');
  }
  lines.push('## Optional', '', `- [Full text of every page](${SITE_URL}${SITE_BASE}/llms-full.txt): the main text of each page above, in Markdown`, `- [Sitemap](${SITE_URL}${SITE_BASE}/sitemap.xml): every address with its language versions`, ...LOCALES.map((l) => `- [Atom feed, ${l.name}](${SITE_URL}${SITE_BASE}${l.prefix}/feed.xml): guides, news and platform pages, newest first`), `- [Plain address list](${SITE_URL}${SITE_BASE}/sitemap.txt)`, `- [Team and technology](${SITE_URL}${SITE_BASE}/humans.txt)`, '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
