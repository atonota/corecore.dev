// Search engine helpers shared by the layout and the tests.

/**
 * Robots meta value for a page. While the site-wide switch (SEARCH_INDEXING in site.config.mjs) is
 * false, every page says "noindex, nofollow". Once it is true, only pages that are never indexed
 * (the thank-you page, the root redirect and the 404 page) say "noindex". null means no tag.
 */
export function robotsContent({ indexing, noindex }) {
  if (!indexing) return 'noindex, nofollow';
  return noindex ? 'noindex' : null;
}
