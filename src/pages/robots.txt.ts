import type { APIRoute } from 'astro';
import { SITE_URL, SITE_BASE } from '../site.config.mjs';

// robots.txt points crawlers to the generated sitemap.
export const GET: APIRoute = () => {
  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${SITE_URL}${SITE_BASE}/sitemap.xml`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
