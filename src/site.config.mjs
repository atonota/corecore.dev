// Single source for the product name, domains, repository links, the guideline URL
// and the optional company settings. Pages, components, astro.config.mjs and the tests
// read these values from here. A custom domain later only changes SITE_URL and SITE_BASE.

const env = typeof process !== 'undefined' && process.env ? process.env : {};

/** Base path without a trailing slash: "" for a root domain, "/name" for a project site. */
export function normalizeBase(value) {
  const trimmed = String(value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

/**
 * Search engine indexing switch (owner's decision, 1 December 2026). While it is false, every page
 * carries <meta name="robots"> and <meta name="googlebot"> with "noindex, nofollow"; robots.txt still
 * allows crawling so that crawlers can read those tags. Set it to true when the owner says so.
 */
export const SEARCH_INDEXING = false;

/**
 * IndexNow key (Bing, Yandex and others): public/<key>.txt holds the same value. It is not a secret;
 * it only proves that pings come from this site. The deploy workflow pings only while
 * SEARCH_INDEXING is true (scripts/indexnow.mjs).
 */
export const INDEXNOW_KEY = '527b4d4efdd9086154a398823994cf4f';

/** Origin of the deployed site, without a trailing slash. Production: the custom domain. */
export const SITE_URL = String(env.SITE_URL || 'https://corecore.dev').replace(/\/+$/, '');

/**
 * Base path of the deployed site: "" because the site lives at the root of its custom domain.
 * A GitHub Pages project address would need SITE_BASE=/corecore.dev; every address follows it.
 */
export const SITE_BASE = normalizeBase(env.SITE_BASE ?? '');

const githubOrg = 'atonota';
const githubOrgUrl = `https://github.com/${githubOrg}`;

export const site = {
  productName: 'corecore',
  // The wordmark draws the name in two parts; the second part uses the accent colour.
  wordmark: { lead: 'core', accent: 'core' },
  identityProductName: 'idp pass',
  firstAppName: 'HRMS TR',

  // This site (technical) and the customer site.
  devSiteUrl: `${SITE_URL}${SITE_BASE}`,
  appSiteUrl: 'https://corecore.app',

  // Requirements, decisions and roadmap live on the guideline site (Turkish only today).
  guidelineUrl: 'https://karacaismail.github.io/frappesetup/',
  guidelineLocale: 'tr',

  githubOrg,
  githubOrgUrl,
  siteRepoUrl: `${githubOrgUrl}/corecore.dev`,
  siteIssuesUrl: `${githubOrgUrl}/corecore.dev/issues`,
  backendRepoUrl: `${githubOrgUrl}/corecore`,
  securityAdvisoryUrl: `${githubOrgUrl}/corecore/security/advisories/new`,
  githubPrivacyUrl: 'https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement',

  // Browser UI colour per scheme: the same values as --c-bg in tokens.css (a test compares them).
  themeColor: { light: '#f5f7f6', dark: '#0d1211' },

  // Date this site's statements were checked against the project documents (ISO date).
  asOf: '2026-11-30',
};

/**
 * Company settings. The footer and the pages show a field only when it has a value.
 * Today the legal fields hold German placeholder ("Muster") values: `demo: true` marks them,
 * and the demo report (npm run demo:report) lists them until the owner replaces them
 * with verified data and removes the flag.
 */
export const company = {
  demo: true,
  legal_company_name: 'Musterfirma GmbH',
  registered_address: 'Musterstraße 1, 12345 Musterstadt',
  registration_number: 'Amtsgericht Musterstadt, HRB 123456',
  // Real profile addresses only. The platform name is shown as written link text.
  social_links: [{ platform: 'GitHub', url: githubOrgUrl }],
  contact_channels: {
    // The contact form is rendered only when this endpoint is set.
    form_endpoint: '',
    email: '',
    phone: '',
  },
  status_page_url: '',
};

/**
 * Repositories in the GitHub organisation. `exists: false` means the repository has not
 * been opened yet; pages show it without a link. The role text lives in the message files.
 */
export const repositories = [
  { id: 'backend', name: 'corecore', url: `${githubOrgUrl}/corecore`, exists: true, licence: 'MIT', empty: true },
  { id: 'panel', name: 'corecore-web', url: `${githubOrgUrl}/corecore-web`, exists: false, licence: 'MIT', empty: true },
  { id: 'identity', name: 'idpass', url: `${githubOrgUrl}/idpass`, exists: true, licence: 'MIT', empty: true },
  { id: 'dev-site', name: 'corecore.dev', url: `${githubOrgUrl}/corecore.dev`, exists: true, licence: 'MIT', empty: false },
  { id: 'app-site', name: 'corecore.app', url: `${githubOrgUrl}/corecore.app`, exists: true, licence: 'MIT', empty: false },
];
