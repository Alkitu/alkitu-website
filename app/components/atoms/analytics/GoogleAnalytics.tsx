'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';
import { CONSENT_CHANGE_EVENT, getConsent, type CookieConsent } from '@/lib/cookies/consent';
import { ANALYTICS_CONFIG } from '@/lib/analytics/events';
import { consentModeState, getGa4Id } from '@/lib/analytics/ga4';

/**
 * Loads Google Analytics 4 (and Google Ads, if configured) via gtag.js.
 *
 * Loading rules:
 * - Consent Mode v2 defaults to "denied": the inline script at the top of
 *   <head> (app/[lang]/layout.tsx) sets it before anything else runs.
 * - gtag.js is requested only after `analytics` consent (Google Ads also
 *   requires `marketing` consent). Until then nothing is sent to Google.
 * - On the `cookie-consent-change` window event we push
 *   `gtag('consent', 'update', …)`, so a choice applies without a reload.
 *   Withdrawing analytics consent also sets `ga-disable-<id>`, which stops an
 *   already-loaded gtag.js from sending anything else.
 *
 * Returns `null` and emits no scripts when there is no GA4 ID for this host
 * (see lib/analytics/ga4.ts) and Google Ads is not configured.
 */
export function GoogleAnalytics() {
  const [analyticsAllowed, setAnalyticsAllowed] = useState(false);
  const [marketingAllowed, setMarketingAllowed] = useState(false);

  useEffect(() => {
    const id = getGa4Id();
    const apply = (consent: Pick<CookieConsent, 'analytics' | 'marketing'> | null) => {
      setAnalyticsAllowed(consent?.analytics === true);
      setMarketingAllowed(consent?.marketing === true);
    };
    apply(getConsent());

    const onChange = (e: Event) => {
      const consent = (e as CustomEvent<CookieConsent>).detail ?? getConsent();
      if (!consent) return;
      window.gtag?.('consent', 'update', consentModeState(consent));
      if (id) (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = !consent.analytics;
      apply(consent);
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
  }, []);

  // Only true after mount (client side), so the host is read in the browser.
  const ga4Id = analyticsAllowed ? getGa4Id() : '';
  const shouldLoadGa = ga4Id.length > 0;
  const shouldInitGoogleAds = ANALYTICS_CONFIG.isGoogleAdsConfigured && marketingAllowed;

  if (!shouldLoadGa && !shouldInitGoogleAds) return null;

  // The first configured ID is what loads gtag.js
  const primaryId = shouldLoadGa ? ga4Id : ANALYTICS_CONFIG.googleAdsId;

  return (
    <>
      <Script
        id="gtag-base"
        src={`https://www.googletagmanager.com/gtag/js?id=${primaryId}`}
        strategy="afterInteractive"
      />
      <Script id="gtag-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
          gtag('js', new Date());
          ${shouldLoadGa ? `gtag('config', '${ga4Id}', { anonymize_ip: true });` : ''}
          ${shouldInitGoogleAds ? `gtag('config', '${ANALYTICS_CONFIG.googleAdsId}');` : ''}
        `}
      </Script>
    </>
  );
}

export default GoogleAnalytics;
