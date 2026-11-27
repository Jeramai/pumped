import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

const APP_DIR = join(process.cwd(), 'src', 'app');

export default function sitemap(): MetadataRoute.Sitemap {
  return readdirSync(APP_DIR, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === 'page.tsx')
    .map((entry) => relative(APP_DIR, entry.parentPath).split(sep).filter(Boolean).join('/'))
    .sort()
    .map((route) => ({ url: route ? `${SITE_URL}/${route}/` : `${SITE_URL}/` }));
}
