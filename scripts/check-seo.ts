/**
 * Indexing guard-rails. Fails (exit 1) when the site declares a URL that is
 * not on the canonical origin, or when a sitemap URL would not be indexable.
 *
 *   pnpm check:seo
 *       Static check, no network: no bare-domain URLs in the code, every place
 *       that must agree with lib/site.ts does.
 *
 *   pnpm check:seo --base http://localhost:3000
 *   pnpm check:seo --base https://www.alkitu.com
 *       Also fetches <base>/sitemap.xml and <base>/robots.txt and checks that
 *       every sitemap URL and every hreflang alternate is on SITE_URL, without
 *       duplicates, and that lastmod is not stamped with the request time.
 *
 *   pnpm check:seo --base <url> --crawl
 *       Also requests every sitemap URL (on <base>, so it works against a local
 *       `next start`) and checks: 200 without redirect, no noindex, exactly one
 *       canonical equal to the sitemap URL, og:url equal to the canonical,
 *       hreflang alternates on SITE_URL and reciprocal.
 */

import fs from 'node:fs';
import path from 'node:path';
import { SITE_URL, SITE_HOST, SITE_APEX_HOST } from '../lib/site';

const ROOT = path.resolve(__dirname, '..');
const failures: string[] = [];
const warnings: string[] = [];
const fail = (msg: string) => failures.push(msg);
const warn = (msg: string) => warnings.push(msg);

// ---------------------------------------------------------------- static --

const SCAN_DIRS = ['app', 'lib', 'middleware', 'scripts', 'content', 'components', 'hooks', 'utils'];
const SCAN_FILES = ['next.config.js', 'proxy.ts'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.md', '.mdx']);

// Files allowed to read NEXT_PUBLIC_SITE_URL: transactional links (emails,
// Stripe) that must point at the deployment that sent them, not SEO output.
const SITE_URL_ENV_ALLOWED = new Set([
  'app/api/newsletter/subscribe/route.ts',
  'lib/stripe/invoice-sync.ts',
  'lib/site.ts', // explains why it is not used
  'scripts/check-seo.ts',
]);

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function staticChecks() {
  if (!/^https:\/\/[^/]+$/.test(SITE_URL)) fail(`lib/site.ts: SITE_URL must be an https origin without trailing slash (got ${SITE_URL})`);

  const apexUrl = new RegExp(`https?://${SITE_APEX_HOST.replace(/\./g, '\\.')}(?![\\w.-])`, 'g');
  const files = [
    ...SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d))),
    ...SCAN_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
  ];

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const text = fs.readFileSync(file, 'utf8');
    text.split('\n').forEach((line, i) => {
      if (apexUrl.test(line)) fail(`${rel}:${i + 1}: URL on the bare domain; use ${SITE_URL} (lib/site.ts)`);
      apexUrl.lastIndex = 0;
      if (line.includes('NEXT_PUBLIC_SITE_URL') && !SITE_URL_ENV_ALLOWED.has(rel)) {
        fail(`${rel}:${i + 1}: SEO output must use SITE_URL from lib/site.ts, not NEXT_PUBLIC_SITE_URL`);
      }
    });
  }

  // Places that cannot import lib/site.ts must still agree with it.
  const nextConfig = fs.readFileSync(path.join(ROOT, 'next.config.js'), 'utf8');
  const host = nextConfig.match(/const CANONICAL_HOST = '([^']+)'/)?.[1];
  if (host !== SITE_HOST) fail(`next.config.js: CANONICAL_HOST is ${host}, expected ${SITE_HOST}`);

  for (const script of ['scripts/blog-import.ts', 'scripts/blog-migrate.ts']) {
    const text = fs.readFileSync(path.join(ROOT, script), 'utf8');
    const site = text.match(/const SITE = '([^']+)'/)?.[1];
    if (site && site !== SITE_URL) fail(`${script}: SITE is ${site}, expected ${SITE_URL}`);
  }

  // IndexNow key file must exist and match the script.
  const indexnow = fs.readFileSync(path.join(ROOT, 'scripts/indexnow.ts'), 'utf8');
  const key = indexnow.match(/INDEXNOW_KEY = '([0-9a-f]+)'/)?.[1];
  const keyFile = key && path.join(ROOT, 'public', `${key}.txt`);
  if (!key || !keyFile || !fs.existsSync(keyFile) || fs.readFileSync(keyFile, 'utf8').trim() !== key) {
    fail('IndexNow: public/<key>.txt missing or not matching INDEXNOW_KEY in scripts/indexnow.ts');
  }
}

// ------------------------------------------------------------------ live --

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  alternates: Array<[string, string]>;
}

function parseSitemap(xml: string): SitemapEntry[] {
  return (xml.match(/<url>[\s\S]*?<\/url>/g) ?? []).map((block) => ({
    loc: block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim() ?? '',
    lastmod: block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim(),
    alternates: [...block.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)].map(
      (m) => [m[1], m[2]] as [string, string]
    ),
  }));
}

const onSite = (u: string) => u === SITE_URL || u.startsWith(`${SITE_URL}/`);

/** Fetch a canonical URL on <base> (identical when base is production). */
function toBase(url: string, base: string) {
  return base + url.slice(SITE_URL.length);
}

async function get(url: string, attempts = 3): Promise<Response> {
  for (let i = 1; ; i++) {
    try {
      return await fetch(url, {
        redirect: 'manual',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
      });
    } catch (err) {
      if (i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}

function attr(tag: string, name: string) {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`, 'i'))?.[1];
}
const decode = (s?: string) => s?.replace(/&amp;/g, '&');

async function liveChecks(base: string, crawl: boolean) {
  base = base.replace(/\/$/, '');

  // robots.txt
  const robotsRes = await get(`${base}/robots.txt`);
  if (robotsRes.status !== 200) fail(`robots.txt answered ${robotsRes.status}`);
  const robots = await robotsRes.text();
  const sitemapLines = robots.split('\n').filter((l) => /^sitemap:/i.test(l)).map((l) => l.replace(/^sitemap:\s*/i, '').trim());
  if (!sitemapLines.length) fail('robots.txt has no Sitemap line');
  for (const s of sitemapLines) if (s !== `${SITE_URL}/sitemap.xml`) fail(`robots.txt Sitemap is ${s}, expected ${SITE_URL}/sitemap.xml`);
  if (/^disallow:\s*\/\s*$/im.test(robots)) fail('robots.txt disallows the whole site');

  // sitemap.xml
  const smRes = await get(`${base}/sitemap.xml`);
  if (smRes.status !== 200) {
    fail(`sitemap.xml answered ${smRes.status}`);
    return;
  }
  const entries = parseSitemap(await smRes.text());
  if (!entries.length) fail('sitemap.xml has no <url> entries');

  const seen = new Set<string>();
  for (const e of entries) {
    if (!onSite(e.loc)) fail(`sitemap: ${e.loc} is not on ${SITE_URL}`);
    if (seen.has(e.loc)) fail(`sitemap: duplicate ${e.loc}`);
    seen.add(e.loc);
    if (e.loc === SITE_URL || e.loc === `${SITE_URL}/`) fail(`sitemap: ${e.loc} is the root, which redirects to a locale`);
    for (const [hl, href] of e.alternates) if (!onSite(href)) fail(`sitemap: hreflang ${hl} of ${e.loc} is ${href}, not on ${SITE_URL}`);
    if (e.lastmod && new Date(e.lastmod).getTime() > Date.now() + 60_000) fail(`sitemap: lastmod in the future for ${e.loc}`);
  }

  // lastmod stamped with the request time shows up as many identical, very recent values.
  const recent = new Map<string, number>();
  for (const e of entries) {
    if (!e.lastmod) continue;
    if (Date.now() - new Date(e.lastmod).getTime() < 10 * 60_000) recent.set(e.lastmod, (recent.get(e.lastmod) ?? 0) + 1);
  }
  for (const [value, count] of recent) if (count >= 5) fail(`sitemap: ${count} entries share lastmod ${value} (time of the request, not of the content)`);

  console.log(`sitemap: ${entries.length} URLs, all checked for domain`);
  if (!crawl) return;

  // Crawl every URL.
  type Page = { loc: string; canonical?: string; alternates: Map<string, string> };
  const pages = new Map<string, Page>();
  const queue = [...entries];
  const workers = Array.from({ length: 4 }, async () => {
    for (let e = queue.shift(); e; e = queue.shift()) {
      const res = await get(toBase(e.loc, base));
      if (res.status !== 200) {
        fail(`${e.loc}: status ${res.status}${res.headers.get('location') ? ` -> ${res.headers.get('location')}` : ''}`);
        continue;
      }
      const xRobots = res.headers.get('x-robots-tag') ?? '';
      if (/noindex/i.test(xRobots)) fail(`${e.loc}: X-Robots-Tag ${xRobots}`);
      const html = await res.text();
      const head = html.split('</head>')[0];
      const metas = head.match(/<meta\b[^>]*>/gi) ?? [];
      const links = head.match(/<link\b[^>]*>/gi) ?? [];
      const robotsMeta = metas.filter((t) => /name="(robots|googlebot|bingbot)"/i.test(t)).map((t) => attr(t, 'content') ?? '');
      if (robotsMeta.some((c) => /noindex/i.test(c))) fail(`${e.loc}: meta robots ${robotsMeta.join(' / ')}`);
      const canonicals = links.filter((t) => /rel="canonical"/i.test(t)).map((t) => decode(attr(t, 'href')));
      if (canonicals.length !== 1) fail(`${e.loc}: ${canonicals.length} canonical tags in <head>`);
      else if (canonicals[0] !== e.loc) fail(`${e.loc}: canonical is ${canonicals[0]}`);
      const ogUrl = metas.filter((t) => /property="og:url"/i.test(t)).map((t) => decode(attr(t, 'content')));
      if (ogUrl.length && ogUrl[0] !== canonicals[0]) fail(`${e.loc}: og:url is ${ogUrl[0]}, canonical ${canonicals[0]}`);
      if (!ogUrl.length) warn(`${e.loc}: no og:url`);
      if (!/<title[^>]*>[^<]+<\/title>/i.test(head)) fail(`${e.loc}: no <title> in <head>`);
      if (!metas.some((t) => /name="description"/i.test(t))) warn(`${e.loc}: no meta description`);
      const alternates = new Map<string, string>();
      for (const t of links.filter((l) => /rel="alternate"/i.test(l) && /hreflang=/i.test(l))) {
        const hl = attr(t, 'hreflang') ?? attr(t, 'hrefLang') ?? '';
        const href = decode(attr(t, 'href')) ?? '';
        alternates.set(hl.toLowerCase(), href);
        if (!onSite(href)) fail(`${e.loc}: hreflang ${hl} is ${href}, not on ${SITE_URL}`);
      }
      for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
        try {
          JSON.parse(m[1]);
        } catch {
          fail(`${e.loc}: invalid JSON-LD`);
        }
      }
      pages.set(e.loc, { loc: e.loc, canonical: canonicals[0], alternates });
    }
  });
  await Promise.all(workers);

  // hreflang reciprocity: if A says B is its translation, B must say A back.
  for (const page of pages.values()) {
    const lang = new URL(page.loc).pathname.split('/')[1];
    if (page.alternates.size && page.alternates.get(lang) !== page.loc) fail(`${page.loc}: hreflang ${lang} does not point to itself`);
    for (const [hl, href] of page.alternates) {
      if (hl === 'x-default' || href === page.loc) continue;
      const other = pages.get(href);
      if (!other) {
        fail(`${page.loc}: hreflang ${hl} points to ${href}, which is not in the sitemap`);
        continue;
      }
      if (other.alternates.get(lang) !== page.loc) fail(`${page.loc}: hreflang ${hl} -> ${href} is not reciprocal`);
    }
  }
  console.log(`crawl: ${pages.size}/${entries.length} pages answered 200`);
}

// ------------------------------------------------------------------ main --

async function main() {
  const argv = process.argv.slice(2);
  const baseIdx = argv.indexOf('--base');
  const base = baseIdx >= 0 ? argv[baseIdx + 1] : undefined;
  const crawl = argv.includes('--crawl');

  staticChecks();
  console.log(`static: code scanned for URLs off ${SITE_URL}`);
  if (base) await liveChecks(base, crawl);

  for (const w of warnings) console.log(`warn  ${w}`);
  for (const f of failures) console.log(`FAIL  ${f}`);
  if (failures.length) {
    console.log(`\n${failures.length} problem(s).`);
    process.exit(1);
  }
  console.log('\nOK');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
