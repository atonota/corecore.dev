// Build-time access to the full-width photo bands (src/data/photo-bands.yaml, HAREKET.md 6 and 6a).
// Unknown bands, pages, sections or photos stop the build, and so does a photo shown twice on one page.
import { parse } from 'yaml';
import bandsText from '../data/photo-bands.yaml?raw';
import { fillTokens } from '../loaders/yaml-records.mjs';
import { PAGE_REGISTRY } from './registry.mjs';
import { photo } from './images';

export type BandLayout = 'start' | 'end' | 'center' | 'split';
const LAYOUTS: BandLayout[] = ['start', 'end', 'center', 'split'];

interface BandDef {
  photo: string;
  alt_photos?: string[];
  layout: BandLayout;
  demo?: boolean;
  action: { page: string; intent?: string };
  stat?: { value: number; unit?: string; prefix?: string; suffix?: string };
  texts: Record<string, { title: string; text: string; button: string; stat?: string }>;
}

/** One band placed on a page, with its texts already filled in for the page locale. */
export interface BandUse {
  key: string;
  photo: string;
  layout: BandLayout;
  title: string;
  text?: string;
  html?: string;
  href: string;
  button: string;
  stat?: { item: BandDef['stat']; label: string };
}

const WHERE = 'src/data/photo-bands.yaml';
const data = fillTokens(parse(bandsText), WHERE) as {
  bands: Record<string, BandDef>;
  cta: Record<string, { photo: string; layout: BandLayout }>;
  pages: Record<string, { band: string; after: string; layout?: BandLayout }[]>;
  details: Record<string, { band: string; layout?: BandLayout }>;
};

for (const [key, b] of Object.entries(data.bands)) {
  const where = `${WHERE} bands.${key}`;
  if (!LAYOUTS.includes(b.layout)) throw new Error(`${where}: unknown layout "${b.layout}"`);
  if (!PAGE_REGISTRY[b.action?.page]) throw new Error(`${where}: unknown action page "${b.action?.page}"`);
  for (const id of [b.photo, ...(b.alt_photos ?? [])]) photo(id, where);
  for (const locale of ['de-DE', 'en-GB', 'tr-TR', 'ru-RU']) {
    const t = b.texts?.[locale];
    if (!t?.title || !t.text || !t.button) throw new Error(`${where}: ${locale} needs title, text and button`);
    if (b.stat && !t.stat) throw new Error(`${where}: ${locale} needs a stat label`);
  }
}
const known = (key: string, where: string) => {
  if (!data.bands[key]) throw new Error(`${where}: unknown band "${key}"`);
  return data.bands[key];
};
for (const [page, list] of Object.entries(data.pages ?? {})) {
  if (!PAGE_REGISTRY[page]) throw new Error(`${WHERE} pages.${page}: unknown page`);
  list.forEach((p) => known(p.band, `${WHERE} pages.${page}`));
}
for (const [page, c] of Object.entries(data.cta ?? {})) {
  if (!PAGE_REGISTRY[page]) throw new Error(`${WHERE} cta.${page}: unknown page`);
  if (!LAYOUTS.includes(c.layout)) throw new Error(`${WHERE} cta.${page}: unknown layout "${c.layout}"`);
  photo(c.photo, `${WHERE} cta.${page}`);
}
for (const [coll, d] of Object.entries(data.details ?? {})) known(d.band, `${WHERE} details.${coll}`);

/**
 * Tracks the photos already used on one page so no photo shows twice. A band falls back to its
 * alt_photos; when none is free, the build stops with a clear message.
 */
export function photoPicker(where: string, taken: (string | undefined)[] = []) {
  const used = new Set(taken.filter(Boolean) as string[]);
  return (first: string, alternatives: string[] = [], label = '') => {
    const pick = [first, ...alternatives].find((id) => !used.has(id));
    if (!pick) throw new Error(`${where}: photo band ${label} has no free photo (${first}, ${alternatives.join(', ')} are already on the page)`);
    used.add(pick);
    return pick;
  };
}

// A band whose target page is not published in this locale is left out.
const use = (ctx: any, key: string, layout: BandLayout | undefined, pick: ReturnType<typeof photoPicker>): BandUse | undefined => {
  const b = data.bands[key];
  const t = b.texts[ctx.locale];
  const finalLayout = layout ?? b.layout;
  const href = ctx.page(b.action.page, b.action.intent ? { intent: b.action.intent } : undefined);
  if (!href) return undefined;
  return {
    key,
    photo: pick(b.photo, b.alt_photos, key),
    layout: finalLayout,
    title: t.title,
    text: t.text,
    href,
    button: t.button,
    stat: finalLayout === 'split' && b.stat ? { item: b.stat, label: t.stat! } : undefined,
  };
};

/** Bands of a registry page: the photo for its own cta section and the extra bands after sections. */
/** Every photo id a record shows itself: its own image and the photos of its sections and items. */
function photosOf(value: any, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => photosOf(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if ((k === 'image' || k === 'photo') && typeof v === 'string') out.push(v);
      else if (k !== 'translations') photosOf(v, out);
    }
  }
  return out;
}

export function pageBands(ctx: any, record: any, where: string) {
  const pick = photoPicker(where, photosOf(record));
  const sectionIds = new Set((record.sections ?? []).map((s: any) => s.id));
  const cta = data.cta?.[record.id];
  if (cta && !(record.sections ?? []).some((s: any) => s.type === 'cta')) throw new Error(`${WHERE} cta.${record.id}: the page has no cta section`);
  const after: Record<string, BandUse[]> = {};
  for (const p of data.pages?.[record.id] ?? []) {
    if (!sectionIds.has(p.after)) throw new Error(`${WHERE} pages.${record.id}: no section "${p.after}"`);
    const band = use(ctx, p.band, p.layout, pick);
    if (band) (after[p.after] ??= []).push(band);
  }
  return { cta: cta ? { photo: pick(cta.photo, [], `cta`), layout: cta.layout } : undefined, after };
}

/** The band of a detail page (news items use the key "news"). */
export function detailBand(ctx: any, collection: string, record: any, where: string): BandUse | undefined {
  const key = collection === 'resources' && record.kind === 'news' ? 'news' : collection;
  const d = data.details?.[key];
  if (!d) return undefined;
  return use(ctx, d.band, d.layout, photoPicker(where, photosOf(record)));
}

/** Every band with demo facts, for the owner's demo checklist. */
export const demoBands = () => Object.entries(data.bands).filter(([, b]) => b.demo).map(([k]) => k);
