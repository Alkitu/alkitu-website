// Canonical host. Keep in sync with SITE_URL in lib/site.ts (checked by
// `pnpm check:seo`).
const CANONICAL_HOST = 'www.alkitu.com';
const APEX_HOST = 'alkitu.com';

// Crawlers that must receive metadata (title, canonical, hreflang…) inside
// <head> instead of streamed at the end of <body>. Next.js only blocks for its
// default list (first line, copied from next/dist/shared/lib/router/utils/
// html-bots.js), which leaves out Googlebot and the AI crawlers: on dynamic
// pages such as /projects/[slug] they were getting the canonical in <body>.
const HTML_LIMITED_BOTS = new RegExp(
  [
    '[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight',
    'Googlebot|GPTBot|OAI-SearchBot|ChatGPT-User|PerplexityBot|Perplexity-User|ClaudeBot|Claude-SearchBot|Claude-User|anthropic-ai|CCBot|Amazonbot|meta-externalagent|DuckAssistBot',
  ].join('|'),
  'i'
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true, // Recommended for the `pages` directory, default in `app`.
  htmlLimitedBots: HTML_LIMITED_BOTS,
  images: {
    // unoptimized: true, // Optimización activada para producción
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "cdn-images-1.medium.com",
      },
      {
        protocol: "https",
        hostname: "medium.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "alkitu.com",
      },
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
    ],
  },
  async redirects() {
    return [
      // Safety net: Vercel already sends the bare domain to www at the domain
      // level (today with a 307). If that ever stops, the app itself answers
      // with a permanent redirect to the canonical host.
      {
        source: '/:path*',
        has: [{ type: 'host', value: APEX_HOST }],
        destination: `https://${CANONICAL_HOST}/:path*`,
        permanent: true,
      },
      // Blog posts link to a services index that does not exist (404). Until
      // there is one, send visitors to the services block of the home page.
      // Temporary on purpose, so a future /servicios page can take the URL.
      {
        source: '/:lang(en|es)/:segment(services|servicios)',
        destination: '/:lang#category-section',
        permanent: false,
      },
      // Old link to the unpublished duplicate, without category segment.
      {
        source: '/:lang(en|es)/blog/marketing-4-0-evolucion',
        destination: '/:lang/blog/marketing-digital/marketing-4-0-evolution',
        permanent: true,
      },
      // Duplicate of marketing-4-0-evolution; imported unpublished for review,
      // so without this it would render the blog 404 instead of passing its
      // link equity to the surviving article.
      //
      // Note there is deliberately no rule for the old `/blog/general/:slug`
      // URLs (the previous pipeline resolved every post to that path and the
      // sitemap published them for months). A static rule cannot know a post's
      // real category; the post page resolves it instead and issues a 301 to
      // the canonical URL whenever the category segment does not match.
      {
        source: '/:lang(en|es)/blog/:category/marketing-4-0-evolucion',
        destination: '/:lang/blog/marketing-digital/marketing-4-0-evolution',
        permanent: true,
      },
    ];
  },
  webpack: (config) => {
    // Add support for .riv files as assets
    config.module.rules.push({
      test: /\.riv$/i,
      type: 'asset/resource',
    });

    // Add support for .wasm files (required for Rive runtime)
    config.module.rules.push({
      test: /\.wasm$/i,
      type: 'asset/resource',
    });

    // Enable WebAssembly experiments
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };

    return config;
  },
};

module.exports = nextConfig;
