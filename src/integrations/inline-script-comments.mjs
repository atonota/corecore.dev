// After the build, comment lines leave the inline scripts of the finished pages: Astro ships
// "is:inline" scripts unchanged, and the comments alone would push the pages over the script budget
// (tests/network.spec.ts). Only lines that hold nothing but a "//" comment go; code stays as written.
// Data blocks such as JSON-LD carry a type and are left alone.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function stripInlineComments(html) {
  return html.replace(/(<script>)([\s\S]*?)(<\/script>)/g, (m, open, code, close) => open + code.replace(/^[ \t]*\/\/.*\n/gm, '') + close);
}

export default function inlineScriptComments() {
  return {
    name: 'inline-script-comments',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        for (const name of readdirSync(root, { recursive: true })) {
          if (!name.endsWith('.html')) continue;
          const file = join(root, name);
          writeFileSync(file, stripInlineComments(readFileSync(file, 'utf8')));
        }
      },
    },
  };
}
