import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import MetaParamBuilder from "@/components/MetaParamBuilder";
import AnalyticsScripts from "@/components/AnalyticsScripts";
import { SITE_URL, absoluteUrl, BRAND } from "@shared/brand";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Health Coach for Women Over 40 | Mind and Body Reset Coaching",
    template: "%s | Mind and Body Reset",
  },
  description:
    "Lee Anne Chapman helps women 40+ balance hormones, reverse insulin resistance, quiet food noise, and build lasting habits — without another diet. Book a free discovery call.",
  keywords: [
    "health coach for women over 40",
    "midlife health coach",
    "insulin resistance coach",
    "perimenopause weight loss",
    "hormone balance women 40",
    "food freedom coaching",
    "life coach Utah",
    "Lee Anne Chapman",
    "Mind and Body Reset",
  ],
  authors: [{ name: "Lee Anne Chapman", url: absoluteUrl("/about") }],
  creator: "Lee Anne Chapman",
  openGraph: {
    title: "Health Coach for Women Over 40 | Mind and Body Reset Coaching",
    description:
      "Reclaim your health, balance hormones, and reverse insulin resistance with certified coach Lee Anne Chapman.",
    url: SITE_URL,
    siteName: "Mind and Body Reset",
    images: [
      {
        url: "/logo-new.jpg",
        width: 800,
        height: 800,
        alt: "Mind and Body Reset — Health coaching for women 40+",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Health Coach for Women Over 40 | Mind and Body Reset Coaching",
    description:
      "Reclaim your health, balance hormones, and reverse insulin resistance with Lee Anne Chapman.",
    images: ["/logo-new.jpg"],
  },
  alternates: {
    canonical: SITE_URL,
    types: {
      "application/rss+xml": absoluteUrl("/feed.xml"),
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/manifest.json",
  itunes: {
    appId: BRAND.appStoreId,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MBR Habits",
    startupImage: ["/logo-circular.png"],
  },
  icons: {
    icon: [{ url: "/logo-circular.png", type: "image/png" }],
    apple: [{ url: "/logo-circular.png", sizes: "180x180", type: "image/png" }],
  },
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#3a5a3a" },
    { media: "(prefers-color-scheme: dark)", color: "#3a5a3a" },
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3a5a3a",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["LocalBusiness", "ProfessionalService"],
      "@id": `${SITE_URL}/#business`,
      name: BRAND.name,
      telephone: BRAND.telephone,
      image: absoluteUrl("/logo-new.jpg"),
      url: SITE_URL,
      priceRange: "$$",
      address: {
        "@type": "PostalAddress",
        addressLocality: BRAND.addressLocality,
        addressRegion: BRAND.addressRegion,
        addressCountry: BRAND.addressCountry,
      },
      areaServed: {
        "@type": "Place",
        name: BRAND.areaServed,
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: 40.564978,
        longitude: -111.838973,
      },
      sameAs: [
        BRAND.instagramUrl,
        BRAND.facebookUrl,
        BRAND.youtubeUrl,
        BRAND.tiktokUrl,
      ],
      description:
        "Mind and Body Reset is a mind body coaching practice for women over 40 — hormones, insulin resistance, food noise, and lasting habits with Lee Anne Chapman.",
      founder: { "@id": `${SITE_URL}/#person` },
    },
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: "Lee Anne Chapman",
      jobTitle: "Certified Life Coach and Certified Health Coach",
      description:
        "Certified life and health coach helping women 40+ with midlife health, hormonal changes, food freedom, and sustainable habits.",
      url: absoluteUrl("/about"),
      image: BRAND.coachImageUrl,
      sameAs: [BRAND.instagramUrl, BRAND.facebookUrl, BRAND.youtubeUrl],
      worksFor: { "@id": `${SITE_URL}/#business` },
      knowsAbout: [
        "midlife health",
        "insulin resistance",
        "hormone balance",
        "perimenopause",
        "food freedom",
        "habit coaching",
      ],
      telephone: BRAND.telephone,
      address: {
        "@type": "PostalAddress",
        addressLocality: BRAND.addressLocality,
        addressRegion: BRAND.addressRegion,
        addressCountry: BRAND.addressCountry,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: BRAND.name,
      description: "Reclaim Your Body. Rewire Your Mind. Reset Your Life.",
      publisher: { "@id": `${SITE_URL}/#business` },
      inLanguage: "en-US",
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased font-sans">
        {/* GA4 + Meta: skipped on /admin, /login, /reset-password */}
        <AnalyticsScripts />
        <MetaParamBuilder />
        <Providers>{children}</Providers>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(
                    function(registration) {
                      console.log('ServiceWorker registration successful');
                      window.addEventListener('focus', function() {
                        registration.update();
                      });
                      document.addEventListener('visibilitychange', function() {
                        if (!document.hidden) registration.update();
                      });
                    },
                    function(err) {
                      console.log('ServiceWorker registration failed: ', err);
                    }
                  );
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
