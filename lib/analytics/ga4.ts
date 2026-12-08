/**
 * Google Analytics 4 + Google Consent Mode v2 ("basic") configuration.
 *
 * - The measurement ID comes from NEXT_PUBLIC_GA4_ID when it is set. Otherwise
 *   we fall back to the public web stream of www.alkitu.com, but only on the
 *   production hosts, so Preview deployments and localhost never send data.
 *   (A measurement ID is public by design: it ships in every page's HTML.)
 * - Consent defaults to "denied" for every Google storage type before any tag
 *   runs (see CONSENT_MODE_DEFAULT_SCRIPT, inlined at the top of <head>).
 * - gtag.js itself is only requested after the visitor grants analytics
 *   consent (see app/components/atoms/analytics/GoogleAnalytics.tsx).
 */

import { SITE_HOST, SITE_APEX_HOST } from '@/lib/site';
import { CONSENT_COOKIE, type CookieConsent } from '@/lib/cookies/consent';

/** GA4 web stream of www.alkitu.com. */
export const GA4_PRODUCTION_ID = 'G-JP30R55F55';

/** Hosts where {@link GA4_PRODUCTION_ID} may be used (www.alkitu.com, alkitu.com). */
export const GA4_PRODUCTION_HOSTS: readonly string[] = [SITE_HOST, SITE_APEX_HOST];

const GA4_ENV_ID = process.env.NEXT_PUBLIC_GA4_ID || '';

/**
 * Measurement ID to use on `hostname` (defaults to the current page's host).
 * Returns '' when GA must not load: on the server, on Preview deployments and
 * on localhost, unless NEXT_PUBLIC_GA4_ID is set explicitly.
 */
export function getGa4Id(
  hostname: string = typeof window === 'undefined' ? '' : window.location.hostname,
): string {
  if (GA4_ENV_ID) return GA4_ENV_ID;
  return GA4_PRODUCTION_HOSTS.includes(hostname) ? GA4_PRODUCTION_ID : '';
}

type ConsentChoice = Pick<CookieConsent, 'analytics' | 'marketing'>;

/** Consent Mode v2 state for a stored choice: analytics → GA4, marketing → Google Ads. */
export function consentModeState({ analytics, marketing }: ConsentChoice) {
  const ads = marketing ? 'granted' : 'denied';
  return {
    analytics_storage: analytics ? 'granted' : 'denied',
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
  } as const;
}

/**
 * Inline <head> script: defines dataLayer/gtag, sets every consent type to
 * "denied" by default and, when the `cookie_consent` cookie already grants
 * something, applies that choice right away. It makes no network request.
 */
export const CONSENT_MODE_DEFAULT_SCRIPT = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('consent', 'default', ${JSON.stringify({
  ...consentModeState({ analytics: false, marketing: false }),
  wait_for_update: 500,
})});
try {
  var m = document.cookie.match(/(?:^|; )${CONSENT_COOKIE}=([^;]*)/);
  var c = m && JSON.parse(decodeURIComponent(m[1]));
  if (c && (c.analytics === true || c.marketing === true)) {
    var ads = c.marketing === true ? 'granted' : 'denied';
    gtag('consent', 'update', {
      analytics_storage: c.analytics === true ? 'granted' : 'denied',
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads
    });
  }
} catch (e) {}
`;
