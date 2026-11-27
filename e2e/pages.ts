import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export function sitemapPaths() {
  const xml = readFileSync('out/sitemap.xml', 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
}

// The service worker reloads a first visit once to make the page cross-origin isolated.
export async function gotoIsolated(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 15_000 });
}

export async function expectAccessible(page: Page) {
  await page.waitForFunction(() => document.getAnimations().every((animation) => !(animation instanceof CSSTransition)));
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const summary = violations.map(({ id, help, nodes }) => `${id}: ${help} (${nodes.map((node) => node.target).join(', ')})`);
  expect(summary).toEqual([]);
}

export async function expectFitsScreen(page: Page) {
  const clipped = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const contained = (element: Element) => {
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const clips = getComputedStyle(parent).overflowX !== 'visible';
        if (clips && parent.getBoundingClientRect().right <= width + 1) return true;
      }
      return false;
    };
    return [...document.body.querySelectorAll('*')]
      .filter((element) => {
        const { width: size, right } = element.getBoundingClientRect();
        return size > 0 && right > width + 1 && !contained(element);
      })
      .map((element) => element.outerHTML.slice(0, 80));
  });
  expect(clipped).toEqual([]);
}
