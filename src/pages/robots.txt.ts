import type { APIRoute } from 'astro';
import { SITE_URL, SITE_BASE } from '../site.config.mjs';
import { PUBLIC_DEMO } from '../lib/public-demo.mjs';

// robots.txt points crawlers to the generated sitemap. In public demo mode it disallows crawling.
export const GET: APIRoute = () => {
  const body = ['User-agent: *', PUBLIC_DEMO ? 'Disallow: /' : 'Allow: /', '', `Sitemap: ${SITE_URL}${SITE_BASE}/sitemap.xml`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
