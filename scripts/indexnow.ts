/**
 * IndexNow: tell Bing (and Yandex, Seznam, Naver…) which URLs changed.
 *
 * Never runs on its own: no build step, hook or cron calls it. By default it
 * only prints what it WOULD send; pass `--send` to submit.
 *
 *   pnpm indexnow                       # dry run: every URL of the live sitemap
 *   pnpm indexnow --since 2026-12-01    # only URLs whose lastmod is on/after that date
 *   pnpm indexnow --url https://www.alkitu.com/es/blog   # specific URLs (repeatable)
 *   pnpm indexnow --send                # actually submit
 *
 * The key is public by design: search engines verify it by fetching
 * `${SITE_URL}/${KEY}.txt` (public/<key>.txt). To rotate it, create a new
 * random 32-hex file in public/ with the key as its only content, update
 * INDEXNOW_KEY below, deploy, and delete the old file.
 *
 * Google does not use IndexNow; for Google rely on the sitemap in Search Console.
 */

import { SITE_URL, SITE_HOST } from '../lib/site';

export const INDEXNOW_KEY = 'd1608c32f8538582e2155dbb858a639c';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_URLS = 10_000;

function parseArgs(argv: string[]) {
  const args = { send: false, since: undefined as Date | undefined, urls: [] as string[], sitemap: `${SITE_URL}/sitemap.xml` };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--send') args.send = true;
    else if (a === '--since') args.since = new Date(argv[++i]);
    else if (a === '--url') args.urls.push(argv[++i]);
    else if (a === '--sitemap') args.sitemap = argv[++i];
    else if (a === '--help' || a === '-h') {
      console.log('Usage: pnpm indexnow [--since YYYY-MM-DD] [--url URL]... [--sitemap URL] [--send]');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a}`);
      process.exit(2);
    }
  }
  if (args.since && Number.isNaN(args.since.getTime())) {
    console.error('--since needs a date such as 2026-12-01');
    process.exit(2);
  }
  return args;
}

async function urlsFromSitemap(sitemapUrl: string, since?: Date): Promise<string[]> {
  const res = await fetch(sitemapUrl, { redirect: 'manual' });
  if (res.status !== 200) throw new Error(`${sitemapUrl} answered ${res.status}`);
  const xml = await res.text();
  const out: string[] = [];
  for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
    if (!loc) continue;
    if (since) {
      const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
      if (!lastmod || new Date(lastmod) < since) continue;
    }
    out.push(loc);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const urls = args.urls.length ? args.urls : await urlsFromSitemap(args.sitemap, args.since);

  const foreign = urls.filter((u) => new URL(u).host !== SITE_HOST);
  if (foreign.length) {
    console.error(`Refusing: ${foreign.length} URL(s) are not on ${SITE_HOST}, e.g. ${foreign[0]}`);
    process.exit(1);
  }
  if (!urls.length) {
    console.log('Nothing to send.');
    return;
  }
  if (urls.length > MAX_URLS) {
    console.error(`Too many URLs (${urls.length} > ${MAX_URLS}); narrow it with --since.`);
    process.exit(1);
  }

  const body = {
    host: SITE_HOST,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: urls,
  };

  if (!args.send) {
    console.log(`[dry run] Would POST ${urls.length} URL(s) to ${ENDPOINT}:`);
    for (const u of urls) console.log(`  ${u}`);
    console.log('Re-run with --send to submit.');
    return;
  }

  // The key file must be live first, or every engine rejects the batch (403).
  const keyRes = await fetch(body.keyLocation, { redirect: 'manual' });
  const keyText = keyRes.status === 200 ? (await keyRes.text()).trim() : '';
  if (keyText !== INDEXNOW_KEY) {
    console.error(`Key file ${body.keyLocation} is not live (status ${keyRes.status}). Deploy first.`);
    process.exit(1);
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  // 200 = accepted, 202 = accepted, key validation pending.
  console.log(`IndexNow answered ${res.status} ${res.statusText} for ${urls.length} URL(s).`);
  if (res.status >= 300) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
