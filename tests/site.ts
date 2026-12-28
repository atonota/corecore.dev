// Loads the content records straight from the YAML files (no Astro) and computes the
// expected published routes with the same pure registry helpers the site uses.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { applyContactState, fillTokens } from '../src/loaders/yaml-records.mjs';
import { allRoutes } from '../src/lib/site-data.mjs';
import { LOCALE_CODES } from '../src/lib/registry.mjs';
import { SITE_BASE } from '../src/site.config.mjs';

const COLLECTIONS = ['pages', 'products', 'features', 'services', 'solutions', 'customer_stories', 'resources', 'jobs'] as const;

export function loadRecords() {
  const records: Record<string, any[]> = {};
  for (const name of COLLECTIONS) {
    const dir = join(process.cwd(), 'src', 'content', name);
    records[name] = readdirSync(dir)
      .filter((f) => f.endsWith('.yaml'))
      .map((f) => applyContactState(fillTokens(parse(readFileSync(join(dir, f), 'utf8')), f)));
  }
  return records;
}

export const RECORDS = loadRecords();
export const ROUTES: any[] = allRoutes(RECORDS);

/** Site-relative path without the base, as Playwright's baseURL expects ("de/produkte"). */
export const rel = (path: string) => path.slice(SITE_BASE.length + 1);

/** Every published HTML page plus the 404 page. The root redirect has its own test. */
export const ALL_PAGES: string[] = [...ROUTES.map((r) => rel(r.path)), '404.html'];

/** One page of each kind in each locale, for the slower checks. */
export const SAMPLE_PAGES: string[] = (() => {
  const out: string[] = [];
  const pick = (pred: (r: any) => boolean) => {
    for (const locale of LOCALE_CODES) {
      const r = ROUTES.find((x) => x.locale === locale && pred(x));
      if (r) out.push(rel(r.path));
    }
  };
  pick((r) => r.kind === 'page' && r.id === 'home');
  pick((r) => r.kind === 'page' && r.id === 'products');
  pick((r) => r.kind === 'detail' && r.collection === 'products' && r.id === 'sdk');
  pick((r) => r.kind === 'detail' && r.collection === 'products' && r.id === 'cloud');
  pick((r) => r.kind === 'detail' && r.collection === 'solutions');
  pick((r) => r.kind === 'detail' && r.collection === 'customer_stories');
  pick((r) => r.kind === 'page' && r.id === 'resources');
  pick((r) => r.kind === 'detail' && r.collection === 'resources' && r.id === 'roadmap');
  pick((r) => r.kind === 'detail' && r.collection === 'jobs');
  pick((r) => r.kind === 'page' && r.id === 'company');
  pick((r) => r.kind === 'page' && r.id === 'trust');
  pick((r) => r.kind === 'page' && r.id === 'contact');
  pick((r) => r.kind === 'page' && r.id === 'subprocessors');
  pick((r) => r.kind === 'page' && r.id === 'site_map');
  out.push('404.html');
  return out;
})();

export const localeOfPath = (path: string) =>
  path.startsWith('en-gb') ? 'en-GB' : path.startsWith('tr') ? 'tr-TR' : 'de-DE';
