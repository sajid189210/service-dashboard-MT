import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Vercel serves public/ directly, outside the Express function.
const directory = new URL('../public/vendor/', import.meta.url);
mkdirSync(directory, { recursive: true });
copyFileSync(
  fileURLToPath(import.meta.resolve('vue/dist/vue.esm-browser.prod.js')),
  new URL('vue.js', directory),
);
