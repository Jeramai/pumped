import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { crc32 as nodeCrc32 } from 'node:zlib';
import { crc32, uniqueNames, zip } from '../src/lib/zip.ts';

test('crc32 matches zlib', () => {
  const data = new TextEncoder().encode('pumped image');
  assert.equal(crc32(data), nodeCrc32(data));
});

test('zip round-trips through python zipfile', async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg">' + '<path d="M0 0h10v10z"/>'.repeat(200) + '</svg>';
  const random = Uint8Array.from({ length: 512 }, (_, i) => (i * 7919) % 251);
  const archive = await zip([
    { name: 'logo.svg', data: new Blob([svg]) },
    { name: 'tëst/noise.bin', data: new Blob([random]) },
  ]);
  const dir = mkdtempSync(join(tmpdir(), 'zip-test-'));
  const file = join(dir, 'out.zip');
  writeFileSync(file, Buffer.from(await archive.arrayBuffer()));
  execFileSync('python3', ['-I', '-c', 'import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2])', file, join(dir, 'x')]);
  assert.equal(readFileSync(join(dir, 'x', 'logo.svg'), 'utf8'), svg);
  assert.deepEqual(new Uint8Array(readFileSync(join(dir, 'x', 'tëst', 'noise.bin'))), random);
  assert.ok(archive.size < svg.length);
});

test('uniqueNames numbers repeated names, ignoring case', () => {
  assert.deepEqual(uniqueNames(['a.svg', 'A.svg', 'a.svg', 'b']), ['a.svg', 'A (2).svg', 'a (3).svg', 'b']);
});
