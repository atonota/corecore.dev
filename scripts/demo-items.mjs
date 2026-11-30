// Collects every content item marked `demo: true` (records and sections) with its file path.
// Shared by demo-report.mjs and check-publish.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export const LOCALES = ['de-DE', 'en-GB', 'tr-TR'];

export function demoItems(root = 'src/content') {
  const items = [];
  for (const collection of readdirSync(root).sort()) {
    for (const file of readdirSync(join(root, collection)).filter((f) => f.endsWith('.yaml')).sort()) {
      const path = join(root, collection, file);
      const record = parse(readFileSync(path, 'utf8'));
      const titles = Object.fromEntries(LOCALES.map((l) => [l, record.translations?.[l]?.title ?? '']));
      const published = LOCALES.filter((l) => record.translations?.[l]?.status === 'published');
      if (record.demo) items.push({ path, collection, id: record.id, section: null, titles, published });
      for (const section of record.sections ?? []) {
        if (section.demo) {
          const sectionTitles = Object.fromEntries(LOCALES.map((l) => [l, record.translations?.[l]?.texts?.[section.id]?.title ?? section.id]));
          items.push({ path, collection, id: record.id, section: section.id, titles: sectionTitles, published });
        }
      }
    }
  }
  return items;
}
