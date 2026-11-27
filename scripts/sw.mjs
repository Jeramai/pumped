import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP = new Set(['sw.js', 'robots.txt', 'sitemap.xml', 'opengraph-image.png']);

export function precacheEntries(files) {
  return files
    // The Pages artifact drops hidden files, so precaching one would fail the install.
    .filter((file) => !SKIP.has(file.split('/').pop()) && !file.split('/').some((part) => part.startsWith('.')))
    // The worker keeps these on first use, so the install stays small.
    .filter((file) => !/\.(wasm|onnx)$/.test(file))
    .map((file) => (file === 'index.html' ? '' : file.replace(/(^|\/)index\.html$/, '$1')))
    .sort();
}

export function withPrecache(source, entries, version) {
  const marked = ["const VERSION = 'dev';", 'const PRECACHE = [];'];
  if (!marked.every((line) => source.includes(line))) throw new Error('sw.js lost its VERSION or PRECACHE line');
  return source
    .replace(marked[0], `const VERSION = '${version}';`)
    .replace(marked[1], `const PRECACHE = ${JSON.stringify(entries)};`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'out';
  const files = readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'));
  const entries = precacheEntries(files);
  const hash = createHash('sha256');
  for (const file of files.sort()) hash.update(file).update(readFileSync(join(dir, file)));
  const target = join(dir, 'sw.js');
  writeFileSync(target, withPrecache(readFileSync(target, 'utf8'), entries, hash.digest('hex').slice(0, 12)));
  console.log(`Service worker precaches ${entries.length} files`);
}
