// Form definitions. Labels, hints, options and errors live in the message files under "form".
// A field with `intents` is shown only for those contact intents.
// Choices are radio groups (no native select); there are never more than a handful of options.
import { CONTACT_INTENTS } from './registry.mjs';

export const FORMS = {
  contact: {
    fields: [
      { name: 'intent', type: 'choice', options: CONTACT_INTENTS, required: true, initialFromQuery: 'intent', defaultValue: 'general' },
      { name: 'name', type: 'text', autocomplete: 'name', required: true },
      { name: 'email', type: 'email', autocomplete: 'email', required: true },
      { name: 'organisation', type: 'text', autocomplete: 'organization' },
      { name: 'company_size', type: 'choice', options: ['s', 'm', 'l', 'xl'], intents: ['sales', 'demo'] },
      { name: 'preferred_time', type: 'text', intents: ['demo'] },
      { name: 'partner_type', type: 'choice', options: ['reseller', 'implementation', 'technology'], intents: ['partnership'], required: true },
      { name: 'supplier_category', type: 'text', intents: ['supplier'], required: true },
      { name: 'publication', type: 'text', intents: ['media'], required: true },
      { name: 'message', type: 'textarea', required: true },
      { name: 'privacy', type: 'consent', required: true },
    ],
    context: ['product_id', 'service_id', 'solution_id'],
  },
  support: {
    fields: [
      { name: 'topic', type: 'choice', options: ['question', 'bug', 'account', 'other'], required: true, defaultValue: 'question' },
      { name: 'name', type: 'text', autocomplete: 'name', required: true },
      { name: 'email', type: 'email', autocomplete: 'email', required: true },
      { name: 'workspace', type: 'text' },
      { name: 'message', type: 'textarea', required: true },
      { name: 'privacy', type: 'consent', required: true },
    ],
    context: [],
  },
  speakup: {
    fields: [
      { name: 'category', type: 'choice', options: ['conduct', 'fraud', 'privacy', 'other'], required: true, defaultValue: 'conduct' },
      { name: 'report', type: 'textarea', required: true },
      { name: 'reply_email', type: 'email', autocomplete: 'email' },
      { name: 'privacy', type: 'consent', required: true },
    ],
    context: [],
  },
  application: {
    fields: [
      { name: 'name', type: 'text', autocomplete: 'name', required: true },
      { name: 'email', type: 'email', autocomplete: 'email', required: true },
      { name: 'profile', type: 'url', autocomplete: 'url' },
      { name: 'message', type: 'textarea', required: true },
      { name: 'privacy', type: 'consent', required: true },
    ],
    context: ['job_id'],
  },
};
