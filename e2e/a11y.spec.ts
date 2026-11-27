import { test } from '@playwright/test';
import { expectAccessible, expectFitsScreen, gotoIsolated, sitemapPaths } from './pages';

for (const path of [...sitemapPaths(), '/404.html']) {
  test(`${path} is accessible and fits the screen`, async ({ page }) => {
    await gotoIsolated(page, path);
    await expectAccessible(page);
    await expectFitsScreen(page);
  });
}
