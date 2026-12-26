import type { APIRoute } from 'astro';
import { loadSite } from '../../lib/content';
import { site, SITE_URL, SITE_BASE } from '../../site.config.mjs';
import { LOCALES, absolute } from '../../lib/registry.mjs';
import { recordDate } from '../../lib/record-date.mjs';

// One Atom feed per language (/de/feed.xml, /en-gb/feed.xml, /tr/feed.xml, /ru/feed.xml): guides, news and the
// platform pages, newest change first. Feed readers and AI news collectors find new and changed
// pages here without crawling the whole site. Every head links to its language's feed.
export function getStaticPaths() {
  return LOCALES.map((l) => ({ params: { lang: l.prefix.slice(1) }, props: { code: l.code, prefix: l.prefix } }));
}

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ props }) => {
  const { code, prefix } = props as { code: string; prefix: string };
  const { records, routes } = await loadSite();
  const home = records.pages.find((p: any) => p.id === 'home');
  const entries = routes
    .filter((r: any) => r.locale === code && r.indexable && (r.collection === 'resources' || r.collection === 'features'))
    .map((r: any) => ({ r, tr: r.record.translations[code], updated: recordDate(r.collection, r.id) }))
    .sort((a: any, b: any) => b.updated.localeCompare(a.updated) || a.r.path.localeCompare(b.r.path));
  const newest = entries[0]?.updated ?? site.asOf;
  const self = `${SITE_URL}${SITE_BASE}${prefix}/feed.xml`;
  const xml = [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${code}">`,
    `  <title>${esc(site.productName)}</title>`,
    `  <subtitle>${esc(home.translations[code].summary)}</subtitle>`,
    `  <id>${self}</id>`,
    `  <link rel="self" type="application/atom+xml" href="${self}"/>`,
    `  <link rel="alternate" type="text/html" href="${absolute(`${SITE_BASE}${prefix}`)}"/>`,
    `  <updated>${newest}T00:00:00Z</updated>`,
    `  <author><name>${esc(site.productName)}</name></author>`,
    ...entries.map(({ r, tr, updated }: any) =>
      [
        '  <entry>',
        `    <title>${esc(tr.title)}</title>`,
        `    <link rel="alternate" type="text/html" href="${absolute(r.path)}"/>`,
        `    <id>${absolute(r.path)}</id>`,
        `    <updated>${updated}T00:00:00Z</updated>`,
        `    <summary>${esc(tr.summary.replace(/\s+/g, ' '))}</summary>`,
        '  </entry>',
      ].join('\n'),
    ),
    '</feed>',
    '',
  ].join('\n');
  return new Response(xml, { headers: { 'Content-Type': 'application/atom+xml; charset=utf-8' } });
};
