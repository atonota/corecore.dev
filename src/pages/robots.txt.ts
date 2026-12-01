import type { APIRoute } from 'astro';
import { SITE_URL, SITE_BASE } from '../site.config.mjs';

// robots.txt allows crawling and points crawlers to the generated sitemap. Crawling stays allowed
// even while the pages say noindex: a crawler has to read a page to see its noindex tag.
export const GET: APIRoute = () => {
  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${SITE_URL}${SITE_BASE}/sitemap.xml`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
