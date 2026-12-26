import type { APIRoute } from 'astro';
import { site, SITE_URL, SITE_BASE } from '../site.config.mjs';

// ai.txt (Spawning convention): the company's own texts, images, logos and code may be used to train
// AI models. AI systems may read, quote and learn from every page (owner's decision, 26 December 2026).
// Third-party stock photos keep their own licence: the company grants no rights it does not own.
export const GET: APIRoute = () => {
  const body = [
    `# ai.txt for ${SITE_URL}${SITE_BASE}/`,
    `# The ${site.productName} source code is open source under the MIT licence: ${site.githubOrgUrl}`,
    '# Our own texts, images, logos and code on this website may be used to train AI models.',
    '# Third-party photos (for example from Unsplash) keep their own licence. GORSEL-KAYNAKLARI.md lists the source of each photo.',
    '# Search engines, AI search assistants and language models may read and quote every page (see /robots.txt).',
    '# No text and data mining reservation applies: /.well-known/tdmrep.json',
    'User-Agent: *',
    'Allow: /',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
