// Schreibt Dateiliste und Prüfsummen in sw.js
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const dir = d => readdirSync(new URL(d, root)).map(f => d + f);
export const files = () => Object.fromEntries(['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', ...[...dir('css/'), ...dir('js/'), ...dir('js/games/'), ...dir('vendor/')].filter(f => /\.(js|css|woff2)$/.test(f))].sort()
  .map(f => [f, createHash('sha256').update(readFileSync(new URL(f, root))).digest('hex').slice(0, 16)]));
export const line = () => `const FILES = ${JSON.stringify(files())};`;
if (process.argv[1]?.endsWith('build.js')) {
  const p = new URL('sw.js', root);
  writeFileSync(p, readFileSync(p, 'utf8').replace(/^const FILES = .*$/m, () => line()));
}
