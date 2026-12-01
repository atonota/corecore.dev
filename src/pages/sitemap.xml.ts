import type { APIRoute } from 'astro';
import { execFileSync } from 'node:child_process';
import { getImage } from 'astro:assets';
import { loadSite } from '../lib/content';
import { photo } from '../lib/images';
import { alternatesOf } from '../lib/site-data.mjs';
import { DEFAULT_LOCALE, absolute } from '../lib/registry.mjs';
import { site, SITE_URL } from '../site.config.mjs';

// Machine sitemap generated from the published, indexable records in every locale.
// Drafts, untranslated versions, the root redirect, 404 and the thank-you page are left out.
// lastmod is the date of the record file's last commit (the real change date; the deploy workflow
// fetches the full history), else the date the site's statements were checked. Pages with a photo
// list it as image:image (the same 1200 x 630 crop the social cards use).
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const COLLECTION_FOLDER: Record<string, string> = { pages: 'pages' };

function lastChange(file: string) {
  try {
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { encoding: 'utf8' }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : site.asOf;
  } catch {
    return site.asOf;
  }
}

export const GET: APIRoute = async () => {
  const { routes } = await loadSite();
  const dates = new Map<string, string>();
  const images = new Map<string, string>();
  const urls = [];
  for (const r of routes.filter((x) => x.indexable)) {
    const file = `src/content/${COLLECTION_FOLDER[r.collection] ?? r.collection}/${r.record.id}.yaml`;
    if (!dates.has(file)) dates.set(file, lastChange(file));
    if (r.record.image && !images.has(r.record.image)) {
      const p = photo(r.record.image, `sitemap ${file}`);
      const og = await getImage({ src: p.src, width: 1200, height: 630, fit: 'cover', position: p.crop, format: 'jpg' });
      images.set(r.record.image, `${SITE_URL}${og.src}`);
    }
    const alts = alternatesOf(routes, r.collection, r.id);
    const xDefault = alts.find((a) => a.locale === DEFAULT_LOCALE);
    const lines = [
      `    <loc>${esc(absolute(r.path))}</loc>`,
      `    <lastmod>${dates.get(file)}</lastmod>`,
      ...alts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.locale}" href="${esc(a.url)}"/>`),
      ...(xDefault ? [`    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(xDefault.url)}"/>`] : []),
      ...(r.record.image ? [`    <image:image><image:loc>${esc(images.get(r.record.image)!)}</image:loc></image:image>`] : []),
    ];
    urls.push(`  <url>\n${lines.join('\n')}\n  </url>`);
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
