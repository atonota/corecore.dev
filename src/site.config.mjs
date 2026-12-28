// Single source for the product name, domains, repository links
// and the optional company settings. Pages, components, astro.config.mjs and the tests
// read these values from here. A custom domain later only changes SITE_URL and SITE_BASE.

const env = typeof process !== 'undefined' && process.env ? process.env : {};

/** Base path without a trailing slash: "" for a root domain, "/name" for a project site. */
export function normalizeBase(value) {
  const trimmed = String(value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

/**
 * Search engine indexing switch. The owner opened the site to search engines on 25 December 2026.
 * While it is false, every page carries "noindex, nofollow". While it is true, only system pages
 * (thank-you, redirects, 404) say "noindex, follow"; every other page may be indexed in full.
 */
export const SEARCH_INDEXING = true;

/**
 * IndexNow key (Bing, Yandex and others): public/<key>.txt holds the same value. It is not a secret;
 * it only proves that pings come from this site. The deploy workflow pings only while
 * SEARCH_INDEXING is true (scripts/indexnow.mjs).
 */
export const INDEXNOW_KEY = '527b4d4efdd9086154a398823994cf4f';

/**
 * Google Tag Manager container of this site. It is public, not a secret. The owner decided on
 * 26 December 2026 to measure the site with GA4, Yandex Metrica and Microsoft Clarity, all loaded
 * through this container. The consent banner loads it only after analytics or marketing consent.
 * An empty value turns measurement off.
 */
export const GTM_ID = 'GTM-5KW82K7S';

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

  // The technical documentation (requirements, decisions) is sent on request; no public link.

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
  asOf: '2026-12-25',
};

/**
 * Company settings. The footer and the pages show a field only when it has a value.
 * Real data from the owner (26 December 2026): legal name, address, tax office and tax number.
 * The footer shows only the name and the address (owner's decision, 1 December 2026); the legal
 * notice also shows the tax details. The email address is a proposal of 27 December 2026: the owner
 * still has to confirm that the mailbox receives messages. Telephone,
 * MERSİS number, trade register number, representatives and the person responsible for content are
 * not given yet: they stay out.
 */
export const company = {
  legal_company_name: 'AtonotA Arge Teknolojileri A.Ş.',
  registered_address:
    'Woop Point Hazır Ofis Hizmetleri A.Ş. Deposite Şubesi, İkitelli OSB Mah., Giyim Sanatkarları 1A Blok Sk., Giyim Sanatkarları Tic. Merkezi 1A Blok No:1 A-Blok 1B023, 34490 Başakşehir, İstanbul, Türkiye',
  tax_office: 'Halkalı Vergi Dairesi',
  tax_number: '5050332467',
  // Real profile addresses only. The platform name is shown as written link text.
  social_links: [
    { platform: 'GitHub', url: githubOrgUrl },
    { platform: 'LinkedIn', url: 'https://www.linkedin.com/company/atonota/' },
    { platform: 'YouTube', url: 'https://www.youtube.com/@atonota' },
  ],
  contact_channels: {
    // The forms are shown only when this endpoint is set. While it is empty, every page shows the
    // e-mail address in their place (owner's decision, 27 December 2026). "npm run test:form" sets
    // FORM_ENDPOINT to test the forms.
    form_endpoint: String(env.FORM_ENDPOINT || ''),
    email: 'support@corecore.dev',
    phone: '',
  },
  status_page_url: '',
};

/**
 * Repositories in the GitHub organisation. `exists: false` means the repository has not
 * been opened yet; pages show it without a link. The role text lives in the message files.
 */
export const repositories = [
  // Checked on 25 December 2026: every repository is public and holds code. The back end's core is MIT;
  // one hosting panel extension inside it is AGPL-3.0.
  { id: 'backend', name: 'corecore', url: `${githubOrgUrl}/corecore`, exists: true, licence: 'MIT, AGPL-3.0', empty: false },
  { id: 'panel', name: 'corecore-web', url: `${githubOrgUrl}/corecore-web`, exists: true, licence: 'MIT', empty: false },
  { id: 'identity', name: 'idpass', url: `${githubOrgUrl}/idpass`, exists: true, licence: 'MIT', empty: false },
  { id: 'dev-site', name: 'corecore.dev', url: `${githubOrgUrl}/corecore.dev`, exists: true, licence: 'MIT', empty: false },
  { id: 'app-site', name: 'corecore.app', url: `${githubOrgUrl}/corecore.app`, exists: true, licence: 'MIT', empty: false },
];

// The keys of src/product-status.json. That file is the same in every site of the company, so it keeps its own ids.
export const STATUS_IDS = { product: 'corecore', identity: 'idp-pass' };

/** The company behind the product. Texts link it as {{investor_url}}. */
export const INVESTOR_URL = 'https://atonota.com';
