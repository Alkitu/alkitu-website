/**
 * Canonical origin of the public site — the ONE place it is defined.
 *
 * Everything the site declares to search engines (sitemap, robots.txt,
 * canonical, hreflang, og:url, JSON-LD, RSS, llms.txt, IndexNow) must be built
 * from this constant, never from a hard-coded string or an environment
 * variable. `scripts/check-seo.ts` fails the check if that rule is broken.
 *
 * Why `www`: Vercel serves the site on https://www.alkitu.com and redirects the
 * bare domain (no `www`) there. Declaring bare-domain URLs made every canonical
 * and every sitemap URL a redirect, which is exactly what Google and Bing
 * penalise when choosing what to index.
 *
 * Why not `process.env.NEXT_PUBLIC_SITE_URL`: its value in Vercel is not
 * versioned with the code, so a stale value there (e.g. the bare domain) would
 * silently undo this fix. Preview deployments also canonicalise to production,
 * which is what we want: previews must never compete with the real site.
 *
 * To move the site to another domain, change this constant and the domain
 * configuration in Vercel together.
 */
export const SITE_URL = 'https://www.alkitu.com';

/** Host part of {@link SITE_URL} (`www.alkitu.com`). */
export const SITE_HOST = new URL(SITE_URL).host;

/** Bare domain, which Vercel redirects to {@link SITE_HOST}. */
export const SITE_APEX_HOST = SITE_HOST.replace(/^www\./, '');

/**
 * Absolute URL on the canonical origin.
 * Already-absolute URLs (images on a CDN, for instance) are returned unchanged.
 */
export function absoluteUrl(path = '/'): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** Stable JSON-LD identifiers, so schemas on different pages point at the same entities. */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
