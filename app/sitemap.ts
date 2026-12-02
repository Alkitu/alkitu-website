import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { DEFAULT_LOCALE } from '@/lib/seo';
import {
  getProjectsForSitemap,
  getTermsForSitemap,
  getExistingProfiles,
  newest,
} from '@/lib/sitemap-utils';
import { getAllPosts } from '@/lib/blog/queries';
import type { BlogPost } from '@/lib/types/blog';

/**
 * sitemap.xml
 *
 * Rules (checked by `scripts/check-seo.ts`):
 * - Every URL is on the canonical origin (`SITE_URL`) and answers 200 without
 *   a redirect. That is why the bare root (`/`, which redirects to `/es`) is
 *   not listed.
 * - Only indexable pages: no login, newsletter utilities or noindex landings.
 * - `lastmod` is the real date the content changed. Pages without a reliable
 *   date (about, services, legal…) carry no lastmod rather than a fake one;
 *   the previous version stamped them with the time of each request, which
 *   teaches search engines to ignore the field.
 * - Each entry lists its translations (hreflang), mirroring the page's tags.
 */

// Cached and rebuilt at most once an hour instead of on every request.
export const revalidate = 3600;

type Locale = 'es' | 'en';
const LOCALES: Locale[] = ['es', 'en'];
type Entry = MetadataRoute.Sitemap[number];

const url = (path: string) => `${SITE_URL}${path}`;

/** hreflang block for a page whose path is identical in every locale. */
function samePathLanguages(pathAfterLocale: string) {
  return {
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [l, url(`/${l}${pathAfterLocale}`)])),
      'x-default': url(`/${DEFAULT_LOCALE}${pathAfterLocale}`),
    },
  };
}

/** One entry per locale for a page that exists with the same path in both. */
function bilingual(
  pathAfterLocale: string,
  opts: { lastModified?: Date | ((l: Locale) => Date | undefined); priority: number; changeFrequency: Entry['changeFrequency'] }
): Entry[] {
  return LOCALES.map((locale) => {
    const lastModified =
      typeof opts.lastModified === 'function' ? opts.lastModified(locale) : opts.lastModified;
    return {
      url: url(`/${locale}${pathAfterLocale}`),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: opts.changeFrequency,
      priority: opts.priority,
      alternates: samePathLanguages(pathAfterLocale),
    };
  });
}

function postDate(p: BlogPost): string | null {
  return p.updatedAt ?? p.date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, projects, terms] = await Promise.all([
    getAllPosts(),
    getProjectsForSitemap(),
    getTermsForSitemap(),
  ]);

  const postsIn = (locale: Locale) => posts.filter((p) => p.locale === locale);
  const newestPost = (locale: Locale) => newest(postsIn(locale).map(postDate));
  const newestProject = newest(projects.map((p) => p.updated_at));
  const newestTerm = newest(terms.map((t) => t.updated_at));

  // --- Static pages ---------------------------------------------------------
  const staticEntries: Entry[] = [
    ...bilingual('', {
      // The home lists the latest posts and projects.
      lastModified: (l) => newest([newestPost(l), newestProject]),
      changeFrequency: 'weekly',
      priority: 1.0,
    }),
    ...bilingual('/about', { changeFrequency: 'monthly', priority: 0.8 }),
    ...bilingual('/projects', { lastModified: newestProject, changeFrequency: 'weekly', priority: 0.8 }),
    ...bilingual('/blog', { lastModified: newestPost, changeFrequency: 'weekly', priority: 0.8 }),
    ...bilingual('/contact', { changeFrequency: 'yearly', priority: 0.8 }),
    ...[
      '/servicios/branding',
      '/servicios/marketing-digital',
      '/servicios/product-building',
      '/servicios/ingenieria-de-marca',
      '/servicios/webs-corporativas',
      '/servicios/product-building/web-app-custom',
    ].flatMap((path) => bilingual(path, { changeFrequency: 'monthly', priority: 0.9 })),
    ...bilingual('/privacy-policy', { changeFrequency: 'yearly', priority: 0.3 }),
    ...bilingual('/cookie-policy', { changeFrequency: 'yearly', priority: 0.3 }),
    ...bilingual('/wiki', { lastModified: newestTerm, changeFrequency: 'weekly', priority: 0.7 }),
  ];

  // --- Projects ---------------------------------------------------------------
  const projectEntries = projects.flatMap((project) =>
    bilingual(`/projects/${project.slug}`, {
      lastModified: newest([project.updated_at]),
      changeFrequency: 'monthly',
      priority: 0.6,
    })
  );

  // --- Blog posts -------------------------------------------------------------
  // Translations are paired through translation_group_id (slugs may differ).
  const byGroup = new Map<string, BlogPost[]>();
  for (const post of posts) {
    byGroup.set(post.translationGroupId, [...(byGroup.get(post.translationGroupId) ?? []), post]);
  }

  const postEntries: Entry[] = posts.map((post) => {
    const group = byGroup.get(post.translationGroupId) ?? [post];
    const lastModified = newest([postDate(post)]);
    const entry: Entry = {
      url: url(post.url),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency: 'monthly',
      priority: post.featured ? 0.9 : post.prioridad,
    };
    if (group.length > 1) {
      const es = group.find((p) => p.locale === 'es');
      entry.alternates = {
        languages: {
          ...Object.fromEntries(group.map((p) => [p.locale, url(p.url)])),
          'x-default': url((es ?? post).url),
        },
      };
    }
    return entry;
  });

  // --- Blog categories ----------------------------------------------------------
  const categories = new Map<string, { locales: Set<Locale>; dates: Map<Locale, Date | undefined> }>();
  for (const locale of LOCALES) {
    for (const post of postsIn(locale)) {
      const cat = categories.get(post.categorySlug) ?? { locales: new Set(), dates: new Map() };
      cat.locales.add(locale);
      cat.dates.set(locale, newest([cat.dates.get(locale), postDate(post)]));
      categories.set(post.categorySlug, cat);
    }
  }

  const categoryEntries: Entry[] = [...categories.entries()].flatMap(([slug, cat]) =>
    [...cat.locales].map((locale) => {
      const path = `/blog/${slug}`;
      const lastModified = cat.dates.get(locale);
      return {
        url: url(`/${locale}${path}`),
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: 'weekly' as const,
        priority: 0.8,
        ...(cat.locales.size > 1 ? { alternates: samePathLanguages(path) } : {}),
      };
    })
  );

  // --- Glossary -------------------------------------------------------------------
  const termEntries = terms.flatMap((term) =>
    bilingual(`/wiki/${term.slug}`, {
      lastModified: newest([term.updated_at]),
      changeFrequency: 'monthly',
      priority: 0.6,
    })
  );

  // --- Author profiles (linked from every post they signed) ------------------------
  const authors = [...new Set(posts.map((p) => p.authorUsername).filter((u): u is string => !!u))];
  const profiles = await getExistingProfiles(authors);
  const profileEntries = profiles.flatMap((username) =>
    bilingual(`/profile/${username}`, { changeFrequency: 'monthly', priority: 0.5 })
  );

  return [
    ...staticEntries,
    ...projectEntries,
    ...categoryEntries,
    ...postEntries,
    ...termEntries,
    ...profileEntries,
  ];
}
