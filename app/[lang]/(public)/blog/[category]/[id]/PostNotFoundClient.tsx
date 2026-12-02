'use client';

import { useParams } from 'next/navigation';
import BlogNotFound from '@/app/components/organisms/errors/BlogNotFound';
import type { BlogPost } from '@/lib/types/blog';

/**
 * `not-found.tsx` receives no params, so the locale is read here, on the
 * client, from the current route.
 */
export default function PostNotFoundClient({ posts }: { posts: BlogPost[] }) {
  const params = useParams<{ lang?: string }>();
  const locale = params?.lang === 'en' ? 'en' : 'es';
  return <BlogNotFound allPosts={posts.filter((p) => p.locale === locale)} currentLocale={locale} />;
}
