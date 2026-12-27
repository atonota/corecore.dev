// Routes, publication state, relations and alternates, computed from the content records.
// Pure functions: the Astro build and the Node tests pass in the same plain record shape:
// { pages: Record[], products: Record[], services: ..., solutions, customer_stories, resources, jobs }
// where a record is { id, type, translations: { [locale]: { status, title, summary, slug?, ... } }, ... }.
import {
  DETAIL_TEMPLATES,
  LOCALE_CODES,
  PAGE_REGISTRY,
  SYSTEM_PAGES,
  absolute,
  detailPath,
  localPath,
  registryPath,
} from './registry.mjs';

export const DETAIL_COLLECTIONS = ['products', 'features', 'services', 'solutions', 'customer_stories', 'resources', 'jobs'];

// Owner's decision (26 December 2026): AI crawlers, training crawlers included, read the site, so sample
// content would be learned as fact. A record marked demo: true is never published, whatever its status.
export function isPublished(record, locale) {
  return !record?.demo && record?.translations?.[locale]?.status === 'published';
}

/** The detail template of a record: news resources live under the news listing. */
export function templateOf(collection, record) {
  return collection === 'resources' && record.kind === 'news' ? 'news' : collection;
}

export function pageRecord(records, id) {
  return records.pages.find((p) => p.id === id);
}

export function pagePublished(records, id, locale) {
  return isPublished(pageRecord(records, id), locale);
}

/** Site-relative path of a registry page, or null when it is not published in that locale. */
export function pageHref(records, id, locale) {
  return pagePublished(records, id, locale) ? localPath(locale, registryPath(id, locale)) : null;
}

/** Site-relative path of a detail record, or null when it is not published in that locale. */
export function recordHref(records, collection, id, locale) {
  const record = records[collection].find((r) => r.id === id);
  if (!record || !isPublished(record, locale)) return null;
  const template = templateOf(collection, record);
  if (!pagePublished(records, DETAIL_TEMPLATES[template].parent, locale)) return null;
  return localPath(locale, detailPath(template, record.translations[locale].slug, locale));
}

/** Every published route: registry pages and detail records, in every locale. */
export function allRoutes(records) {
  const routes = [];
  for (const id of Object.keys(PAGE_REGISTRY)) {
    const record = pageRecord(records, id);
    if (!record) throw new Error(`The page registry names "${id}" but src/content/pages has no record for it.`);
    for (const locale of LOCALE_CODES) {
      if (!isPublished(record, locale)) continue;
      routes.push({
        kind: 'page',
        collection: 'pages',
        id,
        locale,
        record,
        path: localPath(locale, registryPath(id, locale)),
        indexable: !SYSTEM_PAGES.has(id),
      });
    }
  }
  for (const collection of DETAIL_COLLECTIONS) {
    for (const record of records[collection]) {
      for (const locale of LOCALE_CODES) {
        if (!isPublished(record, locale)) continue;
        const template = templateOf(collection, record);
        const parent = DETAIL_TEMPLATES[template].parent;
        if (!pagePublished(records, parent, locale)) {
          throw new Error(`${collection}/${record.id} is published in ${locale}, but its listing page "${parent}" is not.`);
        }
        routes.push({
          kind: 'detail',
          collection,
          template,
          id: record.id,
          locale,
          record,
          path: localPath(locale, detailPath(template, record.translations[locale].slug, locale)),
          indexable: true,
        });
      }
    }
  }
  const seen = new Map();
  for (const r of routes) {
    if (seen.has(r.path)) throw new Error(`Two records share the address ${r.path}: ${seen.get(r.path)} and ${r.collection}/${r.id}`);
    seen.set(r.path, `${r.collection}/${r.id}`);
  }
  return routes;
}

/** Published language versions of one record: [{ locale, path, url }] in locale order. */
export function alternatesOf(routes, collection, id) {
  return LOCALE_CODES.map((locale) => routes.find((r) => r.collection === collection && r.id === id && r.locale === locale))
    .filter(Boolean)
    .filter((r) => r.indexable)
    .map((r) => ({ locale: r.locale, path: r.path, url: absolute(r.path) }));
}

/** Records of `collection` whose `field` (a list of ids) contains `id`, published in `locale`. */
export function reverse(records, collection, field, id, locale) {
  return records[collection].filter((r) => (r[field] ?? []).includes(id) && isPublished(r, locale));
}

/** Records named in `ids`, published in `locale`, in the given order. */
export function forward(records, collection, ids, locale) {
  return (ids ?? []).map((id) => records[collection].find((r) => r.id === id)).filter((r) => r && isPublished(r, locale));
}

/** Published records of a collection in a locale, sorted by `order` then id. */
export function publishedList(records, collection, locale, filter = () => true) {
  return records[collection]
    .filter((r) => isPublished(r, locale) && filter(r))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.id.localeCompare(b.id));
}

/** Records shown by a collection section: "news" are resources of kind news; "resources" leaves news out. */
export function collectionRecords(records, collection, locale, { kind, exclude = [] } = {}) {
  const source = collection === 'news' ? 'resources' : collection;
  const list = publishedList(records, source, locale, (r) =>
    !exclude.includes(r.id) &&
    (collection === 'news' ? r.kind === 'news' : collection === 'resources' ? r.kind !== 'news' : true) &&
    (!kind || r.kind === kind),
  );
  if (collection === 'news' || kind === 'event') list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return list;
}

/**
 * Replaces internal link placeholders in rendered Markdown:
 * href="/~page/trust", "/~products/sdk", "/~solutions/x", "/~resources/x".
 * A placeholder to an unpublished target stops the build.
 */
export function resolveLinks(html, records, locale, where) {
  return html.replace(/href="\/~([a-z_]+)\/([a-z0-9_-]+)(#[^"]*)?"/g, (m, kind, id, hash = '') => {
    const href = kind === 'page' ? pageHref(records, id, locale) : recordHref(records, kind, id, locale);
    if (!href) throw new Error(`${where}: link to ${kind}/${id} has no published ${locale} target.`);
    return `href="${href}${hash}"`;
  });
}

/** Checks that every published translation is complete compared with the source locale. */
export function validate(records) {
  const problems = [];
  const all = [['pages', records.pages], ...DETAIL_COLLECTIONS.map((c) => [c, records[c]])];
  for (const [collection, list] of all) {
    for (const record of list) {
      const where = `${collection}/${record.id}`;
      for (const locale of LOCALE_CODES) {
        const tr = record.translations?.[locale];
        if (!tr) {
          problems.push(`${where}: no ${locale} translation block`);
          continue;
        }
        if (tr.status !== 'published') continue;
        for (const field of ['title', 'summary']) if (!tr[field]) problems.push(`${where} ${locale}: ${field} is empty`);
        if (collection !== 'pages' && !tr.slug) problems.push(`${where} ${locale}: slug is empty`);
        if (tr.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(tr.slug)) problems.push(`${where} ${locale}: slug "${tr.slug}" is not lowercase ASCII with hyphens`);
        const source = record.translations['de-DE'];
        if (source && source.status === 'published') {
          for (const key of Object.keys(source.blocks ?? {})) {
            if (!tr.blocks?.[key]) problems.push(`${where} ${locale}: block "${key}" is missing`);
          }
          if ((source.faq ?? []).length !== (tr.faq ?? []).length) problems.push(`${where} ${locale}: FAQ count differs from de-DE`);
        }
        for (const id of textIds(record)) {
          if (!tr.texts?.[id]) problems.push(`${where} ${locale}: text for "${id}" is missing`);
        }
      }
    }
  }
  if (problems.length) throw new Error(`Content problems:\n- ${problems.join('\n- ')}`);
}

/** Section types whose items each need their own entry in `texts`. */
const ITEM_TEXT_TYPES = new Set(['features', 'stats', 'testimonials', 'team', 'offices', 'milestones', 'pricing', 'steps', 'faq', 'cards']);

/** Ids whose title and text live in each translation's `texts` map. */
function textIds(record) {
  const ids = [];
  for (const section of record.sections ?? []) {
    ids.push(section.id);
    if (ITEM_TEXT_TYPES.has(section.type)) for (const item of section.items ?? []) ids.push(item.id);
  }
  for (const card of record.link_cards ?? []) ids.push(card.id);
  for (const group of record.capabilities ?? []) {
    ids.push(group.id);
    for (const item of group.items ?? []) ids.push(item.id);
  }
  for (const phase of record.phases ?? []) ids.push(phase.id);
  for (const row of record.licences ?? []) ids.push(row.id);
  for (const link of record.doc_links ?? []) ids.push(link.id);
  for (const ms of record.milestones ?? []) ids.push(ms.id);
  for (const intent of record.intents ?? []) ids.push(intent);
  return ids;
}
