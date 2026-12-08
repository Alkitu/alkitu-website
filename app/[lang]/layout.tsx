import "../../styles/globals.css";
import { Locale, i18n } from "@/i18n.config";
import { NavBar } from "../components/organisms/navbar";
import { Footer } from "../components/organisms/footer";
import { CookieConsentBanner } from "../components/molecules/cookies-button";
import { VisitTracker } from "../components/analytics";
import { GoogleAnalytics, MetaPixel } from "../components/atoms/analytics";
import { ProjectTransition } from "../components/atoms/intro-loader";
import Providers from "../context/Providers";
import en from "@/app/dictionaries/en.json";
import es from "@/app/dictionaries/es.json";
import { headers } from "next/headers";
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SITE_URL, ORGANIZATION_ID, WEBSITE_ID, absoluteUrl } from '@/lib/site';
import { DEFAULT_OG_IMAGE } from '@/lib/seo';
import { CONSENT_MODE_DEFAULT_SCRIPT } from '@/lib/analytics/ga4';

const translations = { en, es };

// Optimize Google Fonts with next/font (eliminates FOUT/FOIT, no render-blocking @import)
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta',
  preload: true,
});

// SEO: metadataBase is REQUIRED for Open Graph images to resolve correctly
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Alkitu | Ingeniería de Software',
    template: '%s | Alkitu',
  },
  description: 'Soluciones de ingeniería de software y desarrollo web con tecnologías modernas',
  openGraph: {
    title: 'Alkitu',
    description: 'Soluciones de ingeniería de software y desarrollo web',
    // No `url` here on purpose: every page inheriting it would declare the
    // home page as its og:url. Pages set their own via `pageMetadata()`.
    siteName: 'Alkitu',
    locale: 'es_ES',
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Alkitu',
    description: 'Soluciones de ingeniería de software y desarrollo web',
    creator: '@alkitu',
    images: [DEFAULT_OG_IMAGE.url],
  },
  icons: {
    icon: '/icons/Icon_Alkitu.svg',
  },
};

export async function generateStaticParams() {
  return i18n.locales.map((locale) => ({ lang: locale }));
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  // Unknown first segments (e.g. `/apple-touch-icon.png`, which the proxy
  // matcher skips because of the dot) used to reach this layout and crash with
  // a 500 instead of answering 404.
  if (!(i18n.locales as readonly string[]).includes(rawLang)) notFound();
  const lang = rawLang as Locale;
  const initialTranslations = translations[lang];

  // Check if we're in admin routes
  const headersList = await headers();
  const pathname = headersList.get('x-pathname') || '';
  const isAdminRoute = pathname.includes('/admin');

  return (
    <html lang={lang} className={plusJakartaSans.variable} suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        {/* Google Consent Mode v2: everything "denied" until the visitor opts in.
            Must run before any Google tag; it makes no network request. */}
        <script
          id="consent-mode-default"
          dangerouslySetInnerHTML={{ __html: CONSENT_MODE_DEFAULT_SCRIPT }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": ORGANIZATION_ID,
            "name": "Alkitu",
            // Name of the Google Business Profile listing, so both are read as one entity.
            "alternateName": "Agencia Digital Alkitu",
            "url": SITE_URL,
            "logo": absoluteUrl('/images/logo/alkitu-icon-512.png'),
            "image": absoluteUrl(DEFAULT_OG_IMAGE.url),
            "email": "info@alkitu.com",
            "telephone": "+34 611 132 050",
            "description": "Agencia digital especializada en branding, marketing digital, desarrollo web y productos digitales a medida",
            "foundingDate": "2020",
            "founder": [
              { "@type": "Person", "name": "Luis Urdaneta", "jobTitle": "Fundador y CTO" },
              { "@type": "Person", "name": "Leonel Perez", "jobTitle": "Cofundador y Product Builder" }
            ],
            "address": {
              "@type": "PostalAddress",
              "addressLocality": "Valencia",
              "addressRegion": "Comunidad Valenciana",
              "addressCountry": "ES"
            },
            "areaServed": [
              { "@type": "Country", "name": "Spain" },
              { "@type": "Country", "name": "United States" }
            ],
            "knowsAbout": ["branding", "marketing digital", "desarrollo web", "product building", "diseño UI/UX", "SEO", "GEO", "ingeniería de marca"],
            "hasOfferCatalog": {
              "@type": "OfferCatalog",
              "name": "Servicios Digitales",
              "itemListElement": [
                { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Branding" } },
                { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Marketing Digital" } },
                { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Product Building" } },
                { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Webs Corporativas" } },
                { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Ingeniería de Marca" } }
              ]
            },
            "sameAs": [
              "https://www.instagram.com/alkitu_studio/",
              "https://www.linkedin.com/company/alkitu/",
              "https://github.com/alkitu"
            ],
            "contactPoint": {
              "@type": "ContactPoint",
              "email": "info@alkitu.com",
              "telephone": "+34 611 132 050",
              "contactType": "customer service",
              "availableLanguage": ["Spanish", "English"]
            }
          }) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": WEBSITE_ID,
            "name": "Alkitu",
            "url": SITE_URL,
            "inLanguage": ["es", "en"],
            "publisher": { "@id": ORGANIZATION_ID },
            "speakable": {
              "@type": "SpeakableSpecification",
              "cssSelector": ["h1", ".hero-description", "[data-speakable]"]
            }
          }) }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // Read theme from cookie
                  const getCookie = (name) => {
                    const value = document.cookie.match('(^|;)\\\\s*' + name + '\\\\s*=\\\\s*([^;]+)');
                    return value ? value.pop() : null;
                  };

                  let theme = getCookie('theme');

                  // If no cookie, detect system theme and set cookie
                  if (!theme) {
                    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
                    document.cookie = 'theme=' + theme + '; path=/; max-age=31536000; SameSite=Strict';
                  }

                  // Apply theme
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        className='bg-background text-foreground font-body grid grid-cols-1'
        suppressHydrationWarning
      >
        <Providers locale={lang} initialTranslations={initialTranslations}>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-md">
            {lang === 'es' ? 'Saltar al contenido' : 'Skip to content'}
          </a>
          <ProjectTransition />
          <VisitTracker />
          {!isAdminRoute && <NavBar />}
          <main id="main-content" className={isAdminRoute ? 'w-full h-full' : 'max-w-full mt-20 w-full flex flex-col items-center justify-center relative overflow-x-hidden'}>
            {children}
          </main>
          {!isAdminRoute && <Footer />}
          {!isAdminRoute && <CookieConsentBanner />}
          {!isAdminRoute && <GoogleAnalytics />}
          {!isAdminRoute && <MetaPixel />}
        </Providers>
      </body>
    </html>
  );
}
