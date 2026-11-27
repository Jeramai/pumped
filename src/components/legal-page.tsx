import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { LEGAL_UPDATED } from '@/lib/legal';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="legal-page">
      <SiteHeader />
      <main id="main" className="gutter">
        <article className="copy">
          <h1 className="display-title">{title}</h1>
          <p className="text-muted">Last updated {LEGAL_UPDATED}</p>
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
