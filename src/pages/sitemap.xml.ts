import type { APIRoute } from 'astro';
import { loadSite } from '../lib/content';
import { alternatesOf } from '../lib/site-data.mjs';
import { DEFAULT_LOCALE, absolute } from '../lib/registry.mjs';

// Machine sitemap generated from the published, indexable records in every locale.
// Drafts, untranslated versions, the root redirect, 404 and the thank-you page are left out.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async () => {
  const { routes } = await loadSite();
  const urls = routes
    .filter((r) => r.indexable)
    .map((r) => {
      const alts = alternatesOf(routes, r.collection, r.id);
      const xDefault = alts.find((a) => a.locale === DEFAULT_LOCALE);
      const links = [
        ...alts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.locale}" href="${esc(a.url)}"/>`),
        ...(xDefault ? [`    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(xDefault.url)}"/>`] : []),
      ];
      return `  <url>\n    <loc>${esc(absolute(r.path))}</loc>\n${links.join('\n')}\n  </url>`;
    });
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
