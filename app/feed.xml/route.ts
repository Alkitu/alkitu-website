import { getAllPosts } from '@/lib/blog/queries';
import { SITE_URL as BASE_URL, absoluteUrl } from '@/lib/site';

const IMAGE_TYPES: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  gif: 'image/gif',
  avif: 'image/avif',
};

/** RSS enclosures need an absolute URL, a real MIME type and a length. */
function enclosure(image: string): string {
  const ext = image.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
  const type = IMAGE_TYPES[ext] ?? 'image/jpeg';
  return `<enclosure url="${absoluteUrl(image)}" length="0" type="${type}" />`;
}

export async function GET() {
  // Already ordered newest-first by the query; `post.url` uses the stored
  // category slug, so feed links match the canonical URLs.
  const posts = await getAllPosts();

  const itemsXml = posts
    .map((post) => {
      const pubDate = new Date(post.date ?? Date.now()).toUTCString();
      return `    <item>
      <title><![CDATA[${post.title}]]></title>
      <link>${BASE_URL}${post.url}</link>
      <guid isPermaLink="true">${BASE_URL}${post.url}</guid>
      <description><![CDATA[${post.metaDescription ?? post.excerpt ?? ''}]]></description>
      <pubDate>${pubDate}</pubDate>
      <category>${post.categories[0] || 'General'}</category>
      <dc:creator>${post.author ?? 'Alkitu'}</dc:creator>
      ${post.image ? enclosure(post.image) : ''}
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Alkitu Blog</title>
    <link>${BASE_URL}/es/blog</link>
    <description>Blog de Alkitu - Agencia digital especializada en branding, marketing digital y desarrollo web</description>
    <language>es</language>
    <atom:link href="${BASE_URL}/feed.xml" rel="self" type="application/rss+xml" />
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
