import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <>
      <div className="app">
        <SiteHeader />
        <main id="main" className="gutter screen">
          <div />
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h1 className="display-title">Page not found</h1>
            <Link href="/" className="btn btn-primary">
              Upscale an image
            </Link>
          </div>
        </main>
      </div>
      <SiteFooter />
    </>
  );
}
