// Loads every content collection once and returns the plain record shape used by site-data.mjs.
import { getCollection } from 'astro:content';
import { allRoutes, validate } from './site-data.mjs';

const COLLECTIONS = ['pages', 'products', 'features', 'services', 'solutions', 'customer_stories', 'resources', 'jobs'] as const;

export type Records = Record<(typeof COLLECTIONS)[number], any[]>;

let cache: { records: Records; routes: any[] } | null = null;

export async function loadSite() {
  if (cache) return cache;
  const records = {} as Records;
  for (const name of COLLECTIONS) {
    records[name] = (await getCollection(name)).map((entry) => entry.data);
  }
  validate(records);
  cache = { records, routes: allRoutes(records) };
  return cache;
}
