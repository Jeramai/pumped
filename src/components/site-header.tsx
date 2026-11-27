import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';

export function SiteHeader() {
  return (
    <header className="gutter flex h-16 items-center">
      <Link href="/" className="wordmark rounded-lg lowercase">
        {SITE_NAME}
      </Link>
    </header>
  );
}
