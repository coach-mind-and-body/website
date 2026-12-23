"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Calendar } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { GOOGLE_CALENDAR, PROGRAM } from "@shared/brand";
import { BOOK_INTRO } from "@/lib/thinPageCopy";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import { useGoogleAnalytics } from "@/hooks/useGoogleAnalytics";
import { generateMetaEventId, captureFbclidFromUrl } from "@/hooks/useMetaParams";

/** Verbatim client stories from the homepage reviews. Do not rewrite. */
const BOOK_REVIEWS = [
  {
    name: "Sara Giles",
    title: "A lifestyle transformation",
    quote:
      "I came in, wanting to reach my health goals and walked away with so much more - balance, confidence, and a healthier mindset. This wasn't another diet; It was a lifestyle transformation. Thank you Lee Anne!",
  },
  {
    name: "Audrey Schnell",
    title: "Connect, guide and inspire",
    quote:
      "LeeAnne is not only knowledgeable and caring but has the ability to connect, guide and inspire you to reach your goals. That combination is rare.",
  },
  {
    name: "Sherylee",
    title: "Ownership of my health",
    quote:
      "Lee Anne's coaching goes beyond typical health advice. She helps women step out of the quick-fix mindset and into a long term approach that supports your physical and mental health. You feel empowered to take ownership of your health in a way that lasts.",
  },
] as const;

function isReclaimTraffic(searchParams: { get: (key: string) => string | null } | null) {
  const c = (searchParams?.get("utm_campaign") || "").toLowerCase();
  const content = (searchParams?.get("utm_content") || "").toLowerCase();
  const source = (searchParams?.get("utm_source") || "").toLowerCase();
  return (
    c.includes("reclaim") ||
    c.includes("rt_reclaim") ||
    content.includes("invite") ||
    content.includes("book") ||
    source === "meta"
  );
}

/** Search-param UI and view tracking. Kept behind Suspense so the H1 stays in the static HTML. */
function ReclaimBookingExtras() {
  const searchParams = useSearchParams();
  const fromReclaim = useMemo(() => isReclaimTraffic(searchParams), [searchParams]);
  const { trackViewContent } = useMetaPixel();
  const ga = useGoogleAnalytics();

  useEffect(() => {
    captureFbclidFromUrl();
    const eventId = generateMetaEventId();
    if (typeof window !== "undefined") {
      sessionStorage.setItem("meta_schedule_page_event_id", eventId);
    }
    trackViewContent(
      {
        content_name: fromReclaim
          ? "Discovery Call — RECLAIM traffic"
          : "Discovery Call Booking Page",
        content_category: "Coaching",
        content_type: "product",
        value: PROGRAM.fullPrice,
        currency: "USD",
      },
      eventId
    );
    ga.trackViewContent({
      item_name: "Discovery Call",
      item_category: "Coaching",
      value: PROGRAM.fullPrice,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!fromReclaim) return null;
  return (
    <p className="mt-3 text-sm font-semibold" style={{ color: "oklch(0.38 0.10 148)" }}>
      Intro rate still available for the first 10 enrollments · ${PROGRAM.fullPrice}
    </p>
  );
}

/**
 * Discovery call booking is calendar-only.
 * Google Appointment Schedule collects name + email (required for Meet).
 * Actual Schedule conversion fires server-side via GCal sync (CAPI).
 * Browser pixel: ViewContent on page view. Schedule / Lead fire only after
 * the visitor actually interacts with the calendar widget.
 */
export default function Book() {
  const { trackSchedule, trackLead } = useMetaPixel();
  const ga = useGoogleAnalytics();
  const engagedRef = useRef(false);

  /** Fire Schedule when user actually interacts with the booking widget (best browser signal). */
  const markCalendarEngaged = () => {
    if (engagedRef.current) return;
    engagedRef.current = true;
    const eventId =
      (typeof window !== "undefined" &&
        sessionStorage.getItem("meta_schedule_page_event_id")) ||
      generateMetaEventId();
    // Browser Schedule = strong optimization signal; CAPI Schedule fires again on real booking with different event_id
    trackSchedule(
      {
        content_name: "Discovery Call — calendar engaged",
        content_category: "Coaching",
        value: 0,
        currency: "USD",
      },
      `${eventId}_engaged`
    );
    trackLead(
      {
        content_name: "Discovery Call — calendar engaged",
        content_category: "Coaching",
        value: 0,
        currency: "USD",
      },
      `${eventId}_engaged_lead`
    );
    ga.trackLead({
      category: "Coaching",
      label: "Discovery Call Calendar Engaged",
    });
  };

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: "oklch(0.97 0.008 10)" }}>
      <SiteNav />

      <section
        className="py-12 sm:py-16 text-center"
        style={{
          background: "linear-gradient(135deg, oklch(0.93 0.06 75) 0%, oklch(0.97 0.008 10) 60%)",
        }}
      >
        <div className="container max-w-3xl mx-auto px-4">
          <span className="badge-gold mb-4 inline-block">Free · 30 Minutes · No Commitment</span>
          <h1
            className="font-bold mb-4"
            style={{
              fontFamily: "'Cormorant Garamond', serif",
              fontSize: "clamp(2.2rem, 4.5vw, 3.4rem)",
              color: "oklch(0.22 0.02 160)",
            }}
          >
            Book Your Free Discovery Call
          </h1>
          <div
            className="space-y-3 text-left text-base leading-relaxed mx-auto"
            style={{ color: "oklch(0.45 0.02 160)", maxWidth: "40rem" }}
          >
            {BOOK_INTRO.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div className="mt-8 mx-auto flex max-w-xl flex-col items-center gap-4 sm:flex-row sm:items-center sm:text-left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/photos/lee-anne.jpg"
              alt="Lee Anne — Certified Life & Health Coach"
              width={112}
              height={112}
              className="h-24 w-24 shrink-0 rounded-full object-cover sm:h-28 sm:w-28"
              style={{ objectPosition: "top", border: "3px solid oklch(0.90 0.01 160)" }}
            />
            <p className="text-base leading-relaxed" style={{ color: "oklch(0.45 0.02 160)" }}>
              No pressure, no sales pitch—just a calm 30-minute conversation about where you are and
              what makes sense next.
            </p>
          </div>
          <Suspense fallback={null}>
            <ReclaimBookingExtras />
          </Suspense>
        </div>
      </section>

      <section className="pb-16 pt-4">
        <div className="container max-w-4xl mx-auto px-4">
          <div className="max-w-xl mx-auto space-y-3 mb-10">
            <h2
              className="font-bold text-xl mb-2 text-center"
              style={{
                fontFamily: "'Cormorant Garamond', serif",
                color: "oklch(0.22 0.02 160)",
              }}
            >
              What to expect
            </h2>
            {[
              "No sales pressure — just a real conversation",
              "Learn what's actually keeping you stuck",
              "Find out if 6 Habits in 6 Weeks is right for you",
              "Walk away with at least one actionable insight",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2 justify-center sm:justify-start">
                <CheckCircle2
                  size={14}
                  style={{ color: "oklch(0.38 0.10 148)", flexShrink: 0, marginTop: 2 }}
                />
                <span className="text-sm" style={{ color: "oklch(0.45 0.02 160)" }}>
                  {item}
                </span>
              </div>
            ))}
          </div>

          <div
            className="rounded-2xl overflow-hidden shadow-lg mb-10"
            style={{ border: "1px solid oklch(0.90 0.01 160)" }}
            onClick={markCalendarEngaged}
            onFocusCapture={markCalendarEngaged}
            onPointerDown={markCalendarEngaged}
          >
            <div
              className="flex items-center gap-2 px-5 py-3"
              style={{ background: "oklch(0.38 0.10 148)" }}
            >
              <Calendar size={16} style={{ color: "white" }} />
              <span className="text-sm font-bold" style={{ color: "white" }}>
                Select a Date &amp; Time
              </span>
            </div>
            <iframe
              src={GOOGLE_CALENDAR.discoveryCall}
              style={{ border: 0, display: "block", maxWidth: "100%" }}
              width="100%"
              height="700"
              frameBorder="0"
              title="Book a Free Discovery Call with Lee Anne"
            />
          </div>

          <p
            className="text-xs mb-10 text-center leading-relaxed max-w-xl mx-auto"
            style={{ color: "oklch(0.55 0.02 160)" }}
          >
            After you book, Google emails you a confirmation with the Google Meet link. Your name
            and email are pulled into our admin so we can connect it to any free guide or quiz
            you already signed up for.
          </p>

          <div>
            <h2
              className="font-bold text-xl mb-6 text-center"
              style={{
                fontFamily: "'Cormorant Garamond', serif",
                color: "oklch(0.22 0.02 160)",
              }}
            >
              What clients say
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {BOOK_REVIEWS.map((review) => (
                <figure
                  key={review.name}
                  className="rounded-2xl p-5 text-left"
                  style={{
                    background: "oklch(1 0 0)",
                    border: "1px solid oklch(0.90 0.01 160)",
                  }}
                >
                  <blockquote
                    className="text-sm leading-relaxed mb-4"
                    style={{ color: "oklch(0.45 0.02 160)" }}
                  >
                    “{review.quote}”
                  </blockquote>
                  <figcaption>
                    <p
                      className="font-bold text-sm"
                      style={{
                        fontFamily: "'Cormorant Garamond', serif",
                        color: "oklch(0.22 0.02 160)",
                      }}
                    >
                      {review.name}
                    </p>
                    <p className="text-xs" style={{ color: "oklch(0.55 0.02 160)" }}>
                      {review.title}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
