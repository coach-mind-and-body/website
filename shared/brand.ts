// Mind & Body Reset — Brand Constants
// Single source of truth for all brand config, URLs, and copy

/** Canonical production origin (apex, no www). Use everywhere for SEO. */
export const SITE_URL = "https://mindandbodyresetcoach.com";

export function absoluteUrl(path = "/"): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${p}`;
}

export const BRAND = {
  name: "Mind and Body Reset Coaching",
  tagline: "Rewire Your Mind. Reset Your Body. Restore Your Life.",
  coachName: "Lee Anne",
  coachFullName: "Lee Anne Chapman",
  website: SITE_URL,
  logoUrl: "/logo-new.jpg",
  logoWideUrl: "/logo-horizontal.jpg",
  /** Public CloudFront portrait used on /about — also Person JSON-LD image */
  coachImageUrl: "/photos/lee-anne.jpg",
  instagramUrl: "https://www.instagram.com/mindandbodyresetgals/",
  facebookUrl: "https://www.facebook.com/MindandBodyReset",
  youtubeUrl: "https://www.youtube.com/@MindandBodyResetCoach",
  tiktokUrl: "https://www.tiktok.com/@resetgals8",
  appStoreId: "6809038480",
  appStoreUrl: "https://apps.apple.com/app/mind-body-reset/id6809038480",
  appStoreName: "Mind & Body Reset",
  /** Public phone. No street address is published. */
  phoneDisplay: "(801) 331-5319",
  phoneHref: "tel:+18013315319",
  telephone: "+1-801-331-5319",
  locationLine: "Sandy, Utah, serving the Wasatch Front",
  addressLocality: "Sandy",
  addressRegion: "UT",
  addressCountry: "US",
  areaServed: "Wasatch Front",
} as const;

export const GOOGLE_CALENDAR = {
  // Free 30-min discovery call (1st appointment only)
  discoveryCall:
    "https://calendar.google.com/calendar/appointments/schedules/AcZssZ1hsIet71zyFRyzpnpjs1wUWx7ibZhsDTVpOWUR3BE1lQNLirGK6tyRywHa7-xgQz1MaK4zDTHt?gv=true",
  // R.E.C.L.A.I.M. 6-Week Program sessions (50 min, paid clients only)
  reclaimSession:
    "https://calendar.google.com/calendar/appointments/schedules/AcZssZ3tlzR8FWHdYzdtXqI43ULRAnOYehFPjpe7uLgjQn9fJ3udHMCJLlIQhahbQ9-_R-GjtY8r6O5k",
} as const;

export const PROGRAM = {
  name: "6 Habits in 6 Weeks",
  fullName: "6 Habits in 6 Weeks to Quiet Food Noise",
  tagline: "Private coaching to quiet food noise — not another diet",
  sessionCount: 6,
  sessionDurationMins: 50,
  fullPrice: 1200,
  depositPrice: 200,
  balancePrice: 1000,
  kickstartPrice: 597,
  originalPrice: 1200,
  savingsPercent: 50,
  currency: "USD",
} as const;

export const BLOG_CATEGORIES = [
  "Body Image",
  "Hormonal Health",
  "Menopause & Hormonal Health",
  "Mind and Body Reset",
  "Mindful Eating & Nutrition",
  "Mindset & Self-Compassion",
  "Thought Work",
  "Weight Loss Mindset",
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];
