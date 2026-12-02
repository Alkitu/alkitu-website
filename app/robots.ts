import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/**
 * robots.txt
 *
 * Crawlers obey only the most specific group that names them, so a bot with
 * its own group (e.g. Googlebot) ignores the `*` group entirely. Every group
 * therefore repeats the same disallow list; before, the named groups allowed
 * everything, including the admin and API paths.
 *
 * The admin lives under the locale (`/es/admin`, `/en/admin`), not at `/admin`.
 */

const DISALLOW = ['/api/', '/admin/', '/es/admin', '/en/admin'];

// Search and AI crawlers named explicitly (GEO): an explicit allow is read as
// a trust signal by some of them.
const NAMED_BOTS = [
  'Googlebot',
  'Bingbot',
  'Google-Extended',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'anthropic-ai',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOW },
      { userAgent: NAMED_BOTS, allow: '/', disallow: DISALLOW },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
