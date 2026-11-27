import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectAccessible, expectFitsScreen, gotoIsolated } from './pages';

test('upscales several images and packs them in one ZIP', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The model runs once per suite');
  test.setTimeout(120_000);
  await gotoIsolated(page, '/');
  await page.getByLabel('Upload image').setInputFiles(['public/samples/chair.jpg', 'public/samples/dog.jpg']);

  const images = page.getByRole('list', { name: 'Images' });
  await expect(images.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('progressbar', { name: 'Loading the model' })).toBeVisible();
  const zip = page.getByRole('button', { name: 'Download ZIP' });
  await expect(zip).toBeEnabled({ timeout: 100_000 });
  await expect(page.getByText('2 of 2 images upscaled.')).toBeAttached();

  const download = page.waitForEvent('download');
  await zip.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('pumped.zip');
  const bytes = readFileSync(await file.path());
  expect(bytes.subarray(0, 2).toString()).toBe('PK');
  expect(bytes.includes('dog-pumped.jpg')).toBe(true);
  expect(bytes.includes('chair-pumped.jpg')).toBe(true);

  await expectAccessible(page);
  await expectFitsScreen(page);

  await page.getByRole('button', { name: 'Open chair.jpg' }).click();
  await expect(page.getByRole('link', { name: 'Download JPEG' })).toHaveAttribute('download', 'chair-pumped.jpg');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('link', { name: 'Download JPEG' })).toHaveAttribute('download', 'dog-pumped.jpg');
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(images).toBeVisible();
});
