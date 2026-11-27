import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectFitsScreen, gotoIsolated } from './pages';

async function png(page: Page, width: number, height: number, transparent: boolean) {
  const url = await page.evaluate(
    ({ width, height, transparent }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#ff4f1a';
      context.fillRect(0, 0, transparent ? width / 2 : width, height);
      return canvas.toDataURL('image/png');
    },
    { width, height, transparent },
  );
  return Buffer.from(url.split(',')[1], 'base64');
}

const naturalSize = (page: Page) =>
  page.getByRole('img', { name: 'Upscaled image' }).evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });

test('upscales a sample 4x and offers it in its own format', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The model runs once per suite');
  test.setTimeout(120_000);
  await gotoIsolated(page, '/');
  await page.getByRole('group', { name: 'Samples' }).getByRole('button').first().click();
  const download = page.getByRole('link', { name: 'Download JPEG' });
  await expect(download).toBeVisible({ timeout: 100_000 });
  await expect(download).toHaveAttribute('download', 'portrait-pumped.jpg');
  expect(await naturalSize(page)).toEqual([1600, 1064]);

  await expectAccessible(page);
  await expectFitsScreen(page);
});

test('keeps the transparency of a PNG', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The model runs once per suite');
  test.setTimeout(120_000);
  await gotoIsolated(page, '/');
  await page.getByLabel('Upload image').setInputFiles({ name: 'cutout.png', mimeType: 'image/png', buffer: await png(page, 64, 48, true) });
  await expect(page.getByRole('link', { name: 'Download PNG' })).toHaveAttribute('download', 'cutout-pumped.png', { timeout: 100_000 });
  const alpha = await page.getByRole('img', { name: 'Upscaled image' }).evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return [data[3], data[data.length - 1], canvas.width];
  });
  expect(alpha).toEqual([255, 0, 256]);
});

test('upscales a large image 2x and refuses one above 4 megapixels', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The model runs once per suite');
  test.setTimeout(180_000);
  await gotoIsolated(page, '/');
  const upload = page.getByLabel('Upload image');
  await upload.setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: await png(page, 1100, 1000, false) });
  await expect(page.getByRole('link', { name: 'Download PNG' })).toBeVisible({ timeout: 160_000 });
  expect(await naturalSize(page)).toEqual([2200, 2000]);

  await page.getByRole('button', { name: 'New image' }).click();
  await upload.setInputFiles({ name: 'huge.png', mimeType: 'image/png', buffer: await png(page, 2100, 2100, false) });
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('This image is already large. Use one up to 4 megapixels.');
});

test('releases an idle model and loads it again from the cache', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The model runs once per suite');
  test.setTimeout(120_000);
  await page.clock.install();
  await gotoIsolated(page, '/');
  const samples = page.getByRole('group', { name: 'Samples' }).getByRole('button');
  const download = page.getByRole('link', { name: 'Download JPEG' });
  await samples.nth(1).click();
  await expect(download).toHaveAttribute('download', 'dog-pumped.jpg', { timeout: 100_000 });
  expect(page.workers().length).toBeGreaterThan(0);

  await page.clock.fastForward('01:01');
  await expect.poll(() => page.workers().length).toBe(0);

  await page.getByRole('button', { name: 'New image' }).click();
  await samples.nth(2).click();
  await expect(download).toHaveAttribute('download', 'chair-pumped.jpg', { timeout: 60_000 });
});

test('rejects a file that is not an image', async ({ page }) => {
  await gotoIsolated(page, '/');
  await page.getByLabel('Upload image').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Use a PNG, JPEG, WebP, GIF, BMP or AVIF image.');
});

test('becomes cross-origin isolated after the first load, so the model runs on several threads', async ({ page }) => {
  await gotoIsolated(page, '/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upscale any imageto 4× the size');
});
