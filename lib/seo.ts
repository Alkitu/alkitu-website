/**
 * SEO utility functions for generating consistent metadata across pages.
 * Provides hreflang alternates, canonical URLs, Open Graph and common
 * structured-data blocks. Every URL comes from `lib/site.ts`.
 */

import type { Metadata } from 'next';
import { SITE_URL, ORGANIZATION_ID, absoluteUrl } from '@/lib/site';

export type SeoLocale = 'es' | 'en';

/** Locale used for `x-default`: the site's default language. */
export const DEFAULT_LOCALE: SeoLocale = 'es';

const OG_LOCALE: Record<SeoLocale, string> = { es: 'es_ES', en: 'en_US' };

/** Default share image (1200x630) for pages without one of their own. */
export const DEFAULT_OG_IMAGE = {
  url: '/og-default.jpg',
  width: 1200,
  height: 630,
  alt: 'Alkitu - Agencia Digital',
};

/**
 * Generate alternates metadata (canonical + hreflang) for a bilingual page
 * whose path is the same in both locales.
 * @param lang - Current locale ('en' | 'es')
 * @param path - Path after locale (e.g., '/about', '/projects')
 */
export function getSeoAlternates(lang: string, path: string = '') {
  return {
    canonical: `${SITE_URL}/${lang}${path}`,
    languages: {
      'es': `${SITE_URL}/es${path}`,
      'en': `${SITE_URL}/en${path}`,
      'x-default': `${SITE_URL}/${DEFAULT_LOCALE}${path}`,
    },
  };
}

interface PageMetadataInput {
  lang: string;
  /** Path after the locale, e.g. '/about'. Ignored when `alternates` is given. */
  path?: string;
  title: string;
  description?: string | null;
  /** `true` when the title already carries the brand and must skip the `%s | Alkitu` template. */
  absoluteTitle?: boolean;
  /** Share images; defaults to the site-wide one. */
  images?: Array<{ url: string; width?: number; height?: number; alt?: string }>;
  type?: 'website' | 'article' | 'profile';
  /** Override for pages whose translations do not share the same path. */
  alternates?: { canonical: string; languages?: Record<string, string> };
}

/**
 * Complete metadata for a public page: title, description, canonical,
 * hreflang, Open Graph (with og:url = canonical) and Twitter card.
 *
 * Pages must use this instead of inheriting the layout's Open Graph block:
 * a page that inherits it would share the home page's og:url and title.
 */
export function pageMetadata(input: PageMetadataInput): Metadata {
  const lang = (input.lang === 'en' ? 'en' : 'es') as SeoLocale;
  const alternates = input.alternates ?? getSeoAlternates(lang, input.path ?? '');
  const fullTitle = input.absoluteTitle ? input.title : `${input.title} | Alkitu`;
  const description = input.description ?? undefined;
  const images = input.images?.length ? input.images : [DEFAULT_OG_IMAGE];
  const otherLocale: SeoLocale = lang === 'es' ? 'en' : 'es';

  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description,
    alternates,
    openGraph: {
      type: input.type ?? 'website',
      url: alternates.canonical,
      siteName: 'Alkitu',
      title: fullTitle,
      description,
      locale: OG_LOCALE[lang],
      ...(alternates.languages?.[otherLocale] ? { alternateLocale: [OG_LOCALE[otherLocale]] } : {}),
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: images.map((i) => i.url),
    },
  };
}

/** Plain-text excerpt suitable for a meta description (≈155 characters). */
export function toMetaDescription(text: string | null | undefined, max = 155): string | undefined {
  if (!text) return undefined;
  const clean = text
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return undefined;
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}…`;
}

/** Reference to the site's Organization node (defined once in the root layout). */
export const ORGANIZATION_REF = { '@id': ORGANIZATION_ID };

/**
 * Generate ProfessionalService JSON-LD for a service page.
 */
export function getServiceSchema(service: {
  name: string;
  description: string;
  url: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "name": service.name,
    "description": service.description,
    "url": absoluteUrl(service.url),
    "provider": {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      "name": "Alkitu",
      "url": SITE_URL,
    },
    "areaServed": [
      { "@type": "Country", "name": "Spain" },
      { "@type": "Country", "name": "United States" },
    ],
    "availableLanguage": ["Spanish", "English"],
  };
}

/**
 * Generate FAQPage JSON-LD for GEO optimization (+40% AI visibility).
 */
export function getFaqSchema(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map((faq) => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer,
      },
    })),
  };
}
