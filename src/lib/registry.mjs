// Page registry, locales, header and footer structure from the owner's information
// architecture (BILGI-MIMARISI.yaml and DIL-VE-GILT.md). Pure data and URL helpers:
// Astro pages and the Node tests both import this file.
import { SITE_URL, SITE_BASE } from '../site.config.mjs';

/** Locales in the owner's order. The first one is the default and source locale. */
export const LOCALES = [
  { code: 'de-DE', prefix: '/de', name: 'Deutsch', short: 'DE', og: 'de_DE' },
  { code: 'en-GB', prefix: '/en-gb', name: 'English (UK)', short: 'EN', og: 'en_GB' },
  { code: 'tr-TR', prefix: '/tr', name: 'Türkçe', short: 'TR', og: 'tr_TR' },
  // Russian version (owner's request, 26 December 2026). Prepared in its own pull request; it goes
  // live only when the Russia region does.
  { code: 'ru-RU', prefix: '/ru', name: 'Русский', short: 'RU', og: 'ru_RU' },
];
export const DEFAULT_LOCALE = 'de-DE';
export const LOCALE_CODES = LOCALES.map((l) => l.code);
export const localeInfo = (code) => LOCALES.find((l) => l.code === code);

/** id -> menu label and path per locale (paths start with "/" or are empty for the home page). */
export const PAGE_REGISTRY = {
  home: { 'de-DE': ['Startseite', ''], 'en-GB': ['Home', ''], 'tr-TR': ['Ana sayfa', ''], 'ru-RU': ['Главная', ''] },
  products: { 'de-DE': ['Produkte', '/produkte'], 'en-GB': ['Products', '/products'], 'tr-TR': ['Ürünler', '/urunler'], 'ru-RU': ['Продукты', '/produkty'] },
  platform: { 'de-DE': ['Plattform', '/plattform'], 'en-GB': ['Platform', '/platform'], 'tr-TR': ['Platform', '/platform'], 'ru-RU': ['Платформа', '/platforma'] },
  services: { 'de-DE': ['Dienstleistungen', '/dienstleistungen'], 'en-GB': ['Services', '/services'], 'tr-TR': ['Hizmetler', '/hizmetler'], 'ru-RU': ['Услуги', '/uslugi'] },
  solutions: { 'de-DE': ['Lösungen', '/loesungen'], 'en-GB': ['Solutions', '/solutions'], 'tr-TR': ['Çözümler', '/cozumler'], 'ru-RU': ['Решения', '/resheniya'] },
  // Use cases: worked examples of how a kind of company uses the real features. No invented customers.
  customers: { 'de-DE': ['Anwendungsbeispiele', '/anwendungsbeispiele'], 'en-GB': ['Use cases', '/use-cases'], 'tr-TR': ['Kullanım örnekleri', '/kullanim-ornekleri'], 'ru-RU': ['Примеры использования', '/primery'] },
  resources: { 'de-DE': ['Ressourcen', '/ressourcen'], 'en-GB': ['Resources', '/resources'], 'tr-TR': ['Kaynaklar', '/kaynaklar'], 'ru-RU': ['Материалы', '/materialy'] },
  company: { 'de-DE': ['Über uns', '/unternehmen'], 'en-GB': ['About us', '/company'], 'tr-TR': ['Hakkımızda', '/sirket'], 'ru-RU': ['О нас', '/o-nas'] },
  trust: { 'de-DE': ['Trust Center', '/trust-center'], 'en-GB': ['Trust centre', '/trust-centre'], 'tr-TR': ['Güven merkezi', '/guven-merkezi'], 'ru-RU': ['Центр доверия', '/centr-doveriya'] },
  support: { 'de-DE': ['Support', '/support'], 'en-GB': ['Support', '/support'], 'tr-TR': ['Destek', '/destek'], 'ru-RU': ['Поддержка', '/podderzhka'] },
  contact: { 'de-DE': ['Kontakt', '/kontakt'], 'en-GB': ['Contact us', '/contact'], 'tr-TR': ['İletişim', '/iletisim'], 'ru-RU': ['Контакты', '/kontakty'] },
  privacy: { 'de-DE': ['Datenschutzhinweis', '/rechtliches/datenschutz'], 'en-GB': ['Privacy notice', '/legal/privacy'], 'tr-TR': ['Gizlilik bildirimi', '/yasal/gizlilik'], 'ru-RU': ['Политика обработки персональных данных', '/pravovaya-informaciya/konfidencialnost'] },
  cookies: { 'de-DE': ['Cookie-Richtlinie', '/rechtliches/cookies'], 'en-GB': ['Cookie policy', '/legal/cookies'], 'tr-TR': ['Çerez politikası', '/yasal/cerezler'], 'ru-RU': ['Политика cookie', '/pravovaya-informaciya/cookie'] },
  terms: { 'de-DE': ['Nutzungsbedingungen', '/rechtliches/nutzungsbedingungen'], 'en-GB': ['Terms of use', '/legal/terms'], 'tr-TR': ['Kullanım koşulları', '/yasal/kullanim-kosullari'], 'ru-RU': ['Условия использования', '/pravovaya-informaciya/usloviya'] },
  accessibility: { 'de-DE': ['Barrierefreiheit', '/barrierefreiheit'], 'en-GB': ['Accessibility', '/accessibility'], 'tr-TR': ['Erişilebilirlik', '/erisilebilirlik'], 'ru-RU': ['Доступность', '/dostupnost'] },
  site_map: { 'de-DE': ['Sitemap', '/sitemap'], 'en-GB': ['Sitemap', '/sitemap'], 'tr-TR': ['Site haritası', '/site-haritasi'], 'ru-RU': ['Карта сайта', '/karta-sajta'] },
  news: { 'de-DE': ['Neuigkeiten', '/neuigkeiten'], 'en-GB': ['News', '/news'], 'tr-TR': ['Haberler', '/haberler'], 'ru-RU': ['Новости', '/novosti'] },
  careers: { 'de-DE': ['Karriere', '/unternehmen/karriere'], 'en-GB': ['Careers', '/company/careers'], 'tr-TR': ['Kariyer', '/sirket/kariyer'], 'ru-RU': ['Карьера', '/o-nas/karera'] },
  partners: { 'de-DE': ['Partner werden', '/unternehmen/partner'], 'en-GB': ['Partner with us', '/company/partners'], 'tr-TR': ['İş ortaklığı', '/sirket/is-ortakligi'], 'ru-RU': ['Партнёрам', '/o-nas/partnery'] },
  suppliers: { 'de-DE': ['Lieferanten', '/unternehmen/lieferanten'], 'en-GB': ['Suppliers', '/company/suppliers'], 'tr-TR': ['Tedarikçiler', '/sirket/tedarikciler'], 'ru-RU': ['Поставщикам', '/o-nas/postavshchiki'] },
  responsibility: { 'de-DE': ['Unsere Verantwortung', '/unternehmen/verantwortung'], 'en-GB': ['Our responsibility', '/company/responsibility'], 'tr-TR': ['Sorumluluklarımız', '/sirket/sorumluluk'], 'ru-RU': ['Наша ответственность', '/o-nas/otvetstvennost'] },
  governance: { 'de-DE': ['Unternehmensführung', '/unternehmen/unternehmensfuehrung'], 'en-GB': ['Corporate governance', '/company/governance'], 'tr-TR': ['Kurumsal yönetim', '/sirket/kurumsal-yonetim'], 'ru-RU': ['Корпоративное управление', '/o-nas/upravlenie'] },
  investors: { 'de-DE': ['Investor Relations', '/unternehmen/investor-relations'], 'en-GB': ['Investor relations', '/company/investors'], 'tr-TR': ['Yatırımcı ilişkileri', '/sirket/yatirimci-iliskileri'], 'ru-RU': ['Инвесторам', '/o-nas/investoram'] },
  speak_up: { 'de-DE': ['Hinweisgebersystem', '/unternehmen/hinweisgebersystem'], 'en-GB': ['Speak up', '/company/speak-up'], 'tr-TR': ['Etik bildirim', '/sirket/etik-bildirim'], 'ru-RU': ['Сообщить о нарушении', '/o-nas/soobshchit'] },
  data_processing: { 'de-DE': ['Auftragsverarbeitungsvertrag', '/rechtliches/auftragsverarbeitungsvertrag'], 'en-GB': ['Data processing agreement', '/legal/data-processing-agreement'], 'tr-TR': ['Veri işleme sözleşmesi', '/yasal/veri-isleme-sozlesmesi'], 'ru-RU': ['Соглашение об обработке данных', '/pravovaya-informaciya/soglashenie-ob-obrabotke-dannyh'] },
  subprocessors: { 'de-DE': ['Unterauftragsverarbeiter', '/rechtliches/unterauftragsverarbeiter'], 'en-GB': ['Sub-processors', '/legal/sub-processors'], 'tr-TR': ['Alt veri işleyenler', '/yasal/alt-veri-isleyenler'], 'ru-RU': ['Субобработчики', '/pravovaya-informaciya/subobrabotchiki'] },
  // Trust centre pages (owner's brief of 26 December 2026): service level targets and the security question library.
  sla: { 'de-DE': ['Service-Level', '/trust-center/service-level'], 'en-GB': ['Service levels', '/trust-centre/service-levels'], 'tr-TR': ['Hizmet düzeyi', '/guven-merkezi/hizmet-duzeyi'], 'ru-RU': ['Уровни сервиса', '/centr-doveriya/urovni-servisa'] },
  security_questions: { 'de-DE': ['Sicherheitsfragen', '/trust-center/sicherheitsfragen'], 'en-GB': ['Security questions', '/trust-centre/security-questions'], 'tr-TR': ['Güvenlik soruları', '/guven-merkezi/guvenlik-sorulari'], 'ru-RU': ['Вопросы безопасности', '/centr-doveriya/voprosy-bezopasnosti'] },
  thank_you: { 'de-DE': ['Danke', '/danke'], 'en-GB': ['Thank you', '/thank-you'], 'tr-TR': ['Teşekkürler', '/tesekkurler'], 'ru-RU': ['Спасибо', '/spasibo'] },
  // A German-facing site needs a legal notice before launch. Draft only: no company data yet.
  impressum: { 'de-DE': ['Impressum', '/impressum'], 'en-GB': ['Legal notice', '/legal-notice'], 'tr-TR': ['Künye', '/kunye'], 'ru-RU': ['Сведения о компании', '/svedeniya-o-kompanii'] },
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
