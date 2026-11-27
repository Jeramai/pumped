import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatLabel, scaleFor, tiles, outputName } from '../src/lib/plan.ts';

test('scaleFor picks 4x, then 2x, then refuses', () => {
  assert.equal(scaleFor(1024, 1024), 4);
  assert.equal(scaleFor(1025, 1024), 2);
  assert.equal(scaleFor(2048, 2048), 2);
  assert.equal(scaleFor(2049, 2048), null);
});

test('tiles cover every pixel exactly once and pad inside the image', () => {
  const [width, height] = [530, 301];
  const seen = new Uint8Array(width * height);
  for (const t of tiles(width, height, 256, 16)) {
    assert.ok(t.padX >= 0 && t.padY >= 0 && t.padX + t.padWidth <= width && t.padY + t.padHeight <= height);
    assert.ok(t.padX <= t.x && t.padY <= t.y && t.padX + t.padWidth >= t.x + t.width);
    for (let y = t.y; y < t.y + t.height; y++) for (let x = t.x; x < t.x + t.width; x++) seen[y * width + x]++;
  }
  assert.ok(seen.every((count) => count === 1));
});

test('outputName keeps JPEG and WebP and turns other types into PNG', () => {
  assert.equal(outputName('photo.jpeg', 'image/jpeg'), 'photo-pumped.jpg');
  assert.equal(outputName('art.webp', 'image/webp'), 'art-pumped.webp');
  assert.equal(outputName('anim.gif', 'image/gif'), 'anim-pumped.png');
  assert.equal(outputName('.png', 'image/png'), 'image-pumped.png');
});

test('formatLabel names the download format', () => {
  assert.equal(formatLabel('image/jpeg'), 'JPEG');
  assert.equal(formatLabel('image/avif'), 'PNG');
});
