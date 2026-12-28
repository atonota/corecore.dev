import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { yamlRecords } from './loaders/yaml-records.mjs';

const status = z.enum(['draft', 'published']);
const readiness = z.enum(['ready', 'progress', 'planned']);

const translation = z.looseObject({
  status,
  title: z.string(),
  summary: z.string(),
  slug: z.string().optional(),
  body: z.string().optional(),
  body_html: z.string(),
});

const record = {
  id: z.string(),
  type: z.string(),
  owner: z.string(),
  order: z.number().optional(),
  /** The head photo shows only beside the text (56rem and wider); narrow screens neither show nor download it. */
  image_wide_only: z.boolean().default(false),
  readiness: readiness.optional(),
  product_ids: z.array(z.string()).optional(),
  service_ids: z.array(z.string()).optional(),
  solution_ids: z.array(z.string()).optional(),
  translations: z.object({ 'de-DE': translation, 'en-GB': translation, 'tr-TR': translation }),
};

const make = (folder: string, extra = {}) =>
  defineCollection({ loader: yamlRecords(folder), schema: z.looseObject({ ...record, ...extra }) });

export const collections = {
  pages: make('pages'),
  products: make('products'),
  // Platform features: one page per capability area, checked against the product repository.
  features: make('features'),
  services: make('services'),
  solutions: make('solutions', { kind: z.enum(['industry', 'use_case']) }),
  customer_stories: make('customer_stories'),
  resources: make('resources', { kind: z.enum(['article', 'guide', 'report', 'event', 'news']) }),
  jobs: make('jobs'),
};
