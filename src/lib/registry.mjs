// Page registry, locales, header and footer structure from the owner's information
// architecture (BILGI-MIMARISI.yaml and DIL-VE-GILT.md). Pure data and URL helpers:
// Astro pages and the Node tests both import this file.
import { SITE_URL, SITE_BASE, site } from '../site.config.mjs';

/** Locales in the owner's order. The first one is the default and source locale. */
export const LOCALES = [
  { code: 'de-DE', prefix: '/de', name: 'Deutsch', short: 'DE', og: 'de_DE' },
  { code: 'en-GB', prefix: '/en-gb', name: 'English (UK)', short: 'EN', og: 'en_GB' },
  { code: 'tr-TR', prefix: '/tr', name: 'Türkçe', short: 'TR', og: 'tr_TR' },
];
export const DEFAULT_LOCALE = 'de-DE';
export const LOCALE_CODES = LOCALES.map((l) => l.code);
export const localeInfo = (code) => LOCALES.find((l) => l.code === code);

/** id -> menu label and path per locale (paths start with "/" or are empty for the home page). */
export const PAGE_REGISTRY = {
  home: { 'de-DE': ['Startseite', ''], 'en-GB': ['Home', ''], 'tr-TR': ['Ana sayfa', ''] },
  products: { 'de-DE': ['Produkte', '/produkte'], 'en-GB': ['Products', '/products'], 'tr-TR': ['Ürünler', '/urunler'] },
  platform: { 'de-DE': ['Plattform', '/plattform'], 'en-GB': ['Platform', '/platform'], 'tr-TR': ['Platform', '/platform'] },
  services: { 'de-DE': ['Dienstleistungen', '/dienstleistungen'], 'en-GB': ['Services', '/services'], 'tr-TR': ['Hizmetler', '/hizmetler'] },
  solutions: { 'de-DE': ['Lösungen', '/loesungen'], 'en-GB': ['Solutions', '/solutions'], 'tr-TR': ['Çözümler', '/cozumler'] },
  // Use cases: worked examples of how a kind of company uses the real features. No invented customers.
  customers: { 'de-DE': ['Anwendungsbeispiele', '/anwendungsbeispiele'], 'en-GB': ['Use cases', '/use-cases'], 'tr-TR': ['Kullanım örnekleri', '/kullanim-ornekleri'] },
  resources: { 'de-DE': ['Ressourcen', '/ressourcen'], 'en-GB': ['Resources', '/resources'], 'tr-TR': ['Kaynaklar', '/kaynaklar'] },
  company: { 'de-DE': ['Über uns', '/unternehmen'], 'en-GB': ['About us', '/company'], 'tr-TR': ['Hakkımızda', '/sirket'] },
  trust: { 'de-DE': ['Trust Center', '/trust-center'], 'en-GB': ['Trust centre', '/trust-centre'], 'tr-TR': ['Güven merkezi', '/guven-merkezi'] },
  support: { 'de-DE': ['Support', '/support'], 'en-GB': ['Support', '/support'], 'tr-TR': ['Destek', '/destek'] },
  contact: { 'de-DE': ['Kontakt', '/kontakt'], 'en-GB': ['Contact us', '/contact'], 'tr-TR': ['İletişim', '/iletisim'] },
  privacy: { 'de-DE': ['Datenschutzhinweis', '/rechtliches/datenschutz'], 'en-GB': ['Privacy notice', '/legal/privacy'], 'tr-TR': ['Gizlilik bildirimi', '/yasal/gizlilik'] },
  cookies: { 'de-DE': ['Cookie-Richtlinie', '/rechtliches/cookies'], 'en-GB': ['Cookie policy', '/legal/cookies'], 'tr-TR': ['Çerez politikası', '/yasal/cerezler'] },
  terms: { 'de-DE': ['Nutzungsbedingungen', '/rechtliches/nutzungsbedingungen'], 'en-GB': ['Terms of use', '/legal/terms'], 'tr-TR': ['Kullanım koşulları', '/yasal/kullanim-kosullari'] },
  accessibility: { 'de-DE': ['Barrierefreiheit', '/barrierefreiheit'], 'en-GB': ['Accessibility', '/accessibility'], 'tr-TR': ['Erişilebilirlik', '/erisilebilirlik'] },
  site_map: { 'de-DE': ['Sitemap', '/sitemap'], 'en-GB': ['Sitemap', '/sitemap'], 'tr-TR': ['Site haritası', '/site-haritasi'] },
  news: { 'de-DE': ['Neuigkeiten', '/neuigkeiten'], 'en-GB': ['News', '/news'], 'tr-TR': ['Haberler', '/haberler'] },
  careers: { 'de-DE': ['Karriere', '/unternehmen/karriere'], 'en-GB': ['Careers', '/company/careers'], 'tr-TR': ['Kariyer', '/sirket/kariyer'] },
  partners: { 'de-DE': ['Partner werden', '/unternehmen/partner'], 'en-GB': ['Partner with us', '/company/partners'], 'tr-TR': ['İş ortaklığı', '/sirket/is-ortakligi'] },
  suppliers: { 'de-DE': ['Lieferanten', '/unternehmen/lieferanten'], 'en-GB': ['Suppliers', '/company/suppliers'], 'tr-TR': ['Tedarikçiler', '/sirket/tedarikciler'] },
  responsibility: { 'de-DE': ['Unsere Verantwortung', '/unternehmen/verantwortung'], 'en-GB': ['Our responsibility', '/company/responsibility'], 'tr-TR': ['Sorumluluklarımız', '/sirket/sorumluluk'] },
  governance: { 'de-DE': ['Unternehmensführung', '/unternehmen/unternehmensfuehrung'], 'en-GB': ['Corporate governance', '/company/governance'], 'tr-TR': ['Kurumsal yönetim', '/sirket/kurumsal-yonetim'] },
  investors: { 'de-DE': ['Investor Relations', '/unternehmen/investor-relations'], 'en-GB': ['Investor relations', '/company/investors'], 'tr-TR': ['Yatırımcı ilişkileri', '/sirket/yatirimci-iliskileri'] },
  speak_up: { 'de-DE': ['Hinweisgebersystem', '/unternehmen/hinweisgebersystem'], 'en-GB': ['Speak up', '/company/speak-up'], 'tr-TR': ['Etik bildirim', '/sirket/etik-bildirim'] },
  data_processing: { 'de-DE': ['Auftragsverarbeitungsvertrag', '/rechtliches/auftragsverarbeitungsvertrag'], 'en-GB': ['Data processing agreement', '/legal/data-processing-agreement'], 'tr-TR': ['Veri işleme sözleşmesi', '/yasal/veri-isleme-sozlesmesi'] },
  subprocessors: { 'de-DE': ['Unterauftragsverarbeiter', '/rechtliches/unterauftragsverarbeiter'], 'en-GB': ['Sub-processors', '/legal/sub-processors'], 'tr-TR': ['Alt veri işleyenler', '/yasal/alt-veri-isleyenler'] },
  // Trust centre pages (owner's brief of 26 December 2026): service level targets and the security question library.
  sla: { 'de-DE': ['Service-Level', '/trust-center/service-level'], 'en-GB': ['Service levels', '/trust-centre/service-levels'], 'tr-TR': ['Hizmet düzeyi', '/guven-merkezi/hizmet-duzeyi'] },
  security_questions: { 'de-DE': ['Sicherheitsfragen', '/trust-center/sicherheitsfragen'], 'en-GB': ['Security questions', '/trust-centre/security-questions'], 'tr-TR': ['Güvenlik soruları', '/guven-merkezi/guvenlik-sorulari'] },
  // Answer-engine fact pages (owner's brief of 26 December 2026): short, dated, sourced statements about
  // the product. Every statement names a file or decision in the public product repository.
  // The product name comes from the config file (white label): label and address both use it.
  about_product: {
    'de-DE': [`Was ist ${site.productName}?`, `/plattform/was-ist-${site.productName.toLowerCase()}`],
    'en-GB': [`What is ${site.productName}?`, `/platform/what-is-${site.productName.toLowerCase()}`],
    'tr-TR': [`${site.productName} nedir?`, `/platform/${site.productName.toLowerCase()}-nedir`],
  },
  specifications: { 'de-DE': ['Technische Daten', '/plattform/technische-daten'], 'en-GB': ['Technical specifications', '/platform/specifications'], 'tr-TR': ['Teknik özellikler', '/platform/teknik-ozellikler'] },
  architecture: { 'de-DE': ['Architektur', '/plattform/architektur'], 'en-GB': ['Architecture', '/platform/architecture'], 'tr-TR': ['Mimari', '/platform/mimari'] },
  comparison: { 'de-DE': ['Vergleich', '/plattform/vergleich'], 'en-GB': ['Comparison', '/platform/comparison'], 'tr-TR': ['Karşılaştırma', '/platform/karsilastirma'] },
  product_faq: { 'de-DE': ['Häufige Fragen', '/plattform/haeufige-fragen'], 'en-GB': ['Frequently asked questions', '/platform/faq'], 'tr-TR': ['Sık sorulan sorular', '/platform/sik-sorulan-sorular'] },
  release_notes: { 'de-DE': ['Versionshinweise', '/plattform/versionshinweise'], 'en-GB': ['Release notes', '/platform/release-notes'], 'tr-TR': ['Sürüm notları', '/platform/surum-notlari'] },
  thank_you: { 'de-DE': ['Danke', '/danke'], 'en-GB': ['Thank you', '/thank-you'], 'tr-TR': ['Teşekkürler', '/tesekkurler'] },
  // A German-facing site needs a legal notice. A lawyer reviewed it (owner, 28 December 2026).
  impressum: { 'de-DE': ['Impressum', '/impressum'], 'en-GB': ['Legal notice', '/legal-notice'], 'tr-TR': ['Künye', '/kunye'] },
};

/** System pages are never indexed and never listed in navigation or sitemaps. */
export const SYSTEM_PAGES = new Set(['thank_you']);

/** Detail templates: collection -> parent listing page id. Paths reuse the parent path. */
export const DETAIL_TEMPLATES = {
  products: { parent: 'products', type: 'product' },
  features: { parent: 'platform', type: 'feature' },
  services: { parent: 'services', type: 'service' },
  solutions: { parent: 'solutions', type: 'solution' },
  customer_stories: { parent: 'customers', type: 'customer_story' },
  resources: { parent: 'resources', type: 'resource' },
  news: { parent: 'news', type: 'news_item' },
  jobs: { parent: 'careers', type: 'job' },
};

/** Parent page of each registry page (for breadcrumbs); missing means the home page. */
export const PAGE_PARENT = {
  careers: 'company',
  partners: 'company',
  suppliers: 'company',
  responsibility: 'company',
  governance: 'company',
  investors: 'company',
  speak_up: 'company',
  data_processing: 'trust',
  subprocessors: 'trust',
  sla: 'trust',
  security_questions: 'trust',
  about_product: 'platform',
  specifications: 'platform',
  architecture: 'platform',
  comparison: 'platform',
  product_faq: 'platform',
  release_notes: 'platform',
};

/** Header navigation (maximum depth two). Labels for dropdowns live in the message files. */
export const HEADER_NAV = [
  { id: 'offerings_menu', type: 'dropdown', label: 'nav.offerings', pages: ['products', 'platform', 'services'] },
  { id: 'solutions_link', type: 'link', page: 'solutions' },
  { id: 'customers_link', type: 'link', page: 'customers' },
  { id: 'resources_menu', type: 'dropdown', label: 'nav.resources', pages: ['resources', 'news', 'support'] },
  { id: 'company_menu', type: 'dropdown', label: 'nav.company', pages: ['company', 'careers', 'partners', 'suppliers', 'responsibility', 'governance', 'investors'] },
];
export const PRIMARY_ACTION = { label: 'nav.primaryAction', page: 'contact', intent: 'sales' };

/** Footer structure. Empty columns are removed. */
export const FOOTER_COLUMNS = [
  { label: 'footer.explore', pages: ['products', 'platform', 'services', 'solutions', 'customers'] },
  { label: 'footer.resources', pages: ['resources', 'news', 'support'] },
  { label: 'footer.company', pages: ['company', 'careers', 'partners', 'suppliers', 'contact'] },
  { label: 'footer.trust', pages: ['trust', 'responsibility', 'governance', 'investors', 'speak_up'] },
];
// The Impressum (legal notice) is added for German-language visitors; German law expects it on every page.
export const FOOTER_BOTTOM = ['privacy', 'cookies', 'terms', 'impressum', 'accessibility', 'site_map'];

/** Contact intents and the query parameters the contact page reads. */
export const CONTACT_INTENTS = ['sales', 'demo', 'partnership', 'supplier', 'media', 'general'];
export const CONTACT_CONTEXT_FIELDS = ['intent', 'product_id', 'service_id', 'solution_id'];

/** Site-relative path (with the base path) for a locale and a path inside it. */
export function localPath(locale, path = '') {
  return `${SITE_BASE}${localeInfo(locale).prefix}${path}`;
}

/** Absolute address on the configured site for a site-relative path. */
export function absolute(sitePath) {
  return `${SITE_URL}${sitePath}`;
}

/** Path of a registry page inside a locale (no base, no prefix). */
export function registryPath(id, locale) {
  const entry = PAGE_REGISTRY[id];
  if (!entry) throw new Error(`Unknown page id: ${id}`);
  return entry[locale][1];
}

export function registryLabel(id, locale) {
  return PAGE_REGISTRY[id][locale][0];
}

/** Path of a detail record inside a locale (no base, no prefix). */
export function detailPath(collection, slug, locale) {
  const tpl = DETAIL_TEMPLATES[collection];
  if (!tpl) throw new Error(`Unknown detail collection: ${collection}`);
  return `${registryPath(tpl.parent, locale)}/${slug}`;
}
