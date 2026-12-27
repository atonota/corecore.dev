// Labels for the context a visitor brings to the contact page (?intent=…&product_id=…): per query
// field a template and the names of the published records. The form and the e-mail link share them.
import { CONTACT_INTENTS } from './registry.mjs';

export function contextLabels(ctx) {
  const names = (collection) =>
    Object.fromEntries(ctx.records[collection].filter((r) => r.translations[ctx.locale].status === 'published').map((r) => [r.id, r.translations[ctx.locale].title]));
  return {
    intent: { __tpl: ctx.t('contact.contextIntent', { value: '{value}' }), ...Object.fromEntries(CONTACT_INTENTS.map((o) => [o, ctx.t(`contact.intent.${o}`)])) },
    product_id: { __tpl: ctx.t('contact.contextProduct', { value: '{value}' }), ...names('products') },
    service_id: { __tpl: ctx.t('contact.contextService', { value: '{value}' }), ...names('services') },
    solution_id: { __tpl: ctx.t('contact.contextSolution', { value: '{value}' }), ...names('solutions') },
  };
}
