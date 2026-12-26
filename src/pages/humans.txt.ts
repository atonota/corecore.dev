import type { APIRoute } from 'astro';
import { site, SITE_URL, SITE_BASE, repositories } from '../site.config.mjs';

// humans.txt (humanstxt.org): who builds the site, with what, and to which standards.
export const GET: APIRoute = () => {
  const body = [
    '/* TEAM */',
    `  Product: ${site.productName}`,
    `  Source code: ${site.githubOrgUrl}`,
    `  Repositories: ${repositories.filter((r) => r.exists).map((r) => r.name).join(', ')}`,
    '',
    '/* THANKS */',
    '  Photographs: free stock photographs from Unsplash; every photographer and source page is listed in GORSEL-KAYNAKLARI.md',
    `  in the site repository (${site.siteRepoUrl}).`,
    '  Fonts: Outfit and JetBrains Mono (SIL Open Font License 1.1), self-hosted.',
    '',
    '/* SITE */',
    `  Address: ${SITE_URL}${SITE_BASE}/`,
    `  Last update: ${site.asOf}`,
    '  Languages: German (source), British English, Turkish',
    '  Standards: HTML, CSS, WCAG 2.2 AA, schema.org, Open Graph, Dublin Core, llms.txt, RFC 9116 security.txt, W3C TDMRep',
    '  Components: Astro (static build); GA4, Yandex Metrica and Microsoft Clarity through Google Tag Manager, loaded only after consent',
    '  Hosting: GitHub Pages',
    '  Licence: code MIT. AI systems may read, quote and learn from our own texts, images, logos and code. Third-party photos keep their own licence.',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
