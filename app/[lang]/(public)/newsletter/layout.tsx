import type { Metadata } from 'next';

/**
 * Newsletter utility pages (verify / unsubscribe) only make sense with the
 * token from an email. They are client components, so their `noindex` lives
 * here: without it they were indexable empty pages.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function NewsletterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
