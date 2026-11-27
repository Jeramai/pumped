import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="site-footer gutter">
      <nav aria-label="About">
        <Link href="/about" prefetch={false}>
          About
        </Link>
      </nav>
    </footer>
  );
}
