import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the Open Graph image the example script writes is checked in', () => {
  const script = readFileSync(new URL('../scripts/example.mjs', import.meta.url), 'utf8');
  const files = [...script.matchAll(/file: [`']([^`']+)[`']/g)].map(([, file]) => file);
  assert.equal(files.length, 1);
  for (const file of files) assert.ok(readFileSync(new URL(`../${file}`, import.meta.url)).length > 0, `run bun run example for ${file}`);
});
