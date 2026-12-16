"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BRAND, PROGRAM } from "@shared/brand";
import { trpc } from "@/lib/trpc";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import {
  getMetaParams,
  generateMetaEventId,
  captureFbclidFromUrl,
} from "@/hooks/useMetaParams";
import { useGoogleAnalytics } from "@/hooks/useGoogleAnalytics";

/** Full rate for value anchor. Intro price = PROGRAM.fullPrice ($597). Matches ad videos. */
const USUAL_PRICE = 1200;
/** Intro cohort — first N enrollments at intro rate. */
const SPOTS = 10;
/**
 * Soft deadline for scarcity (honest window). Update when you open a new cohort.
 * Shown as “or by [date], whichever comes first.”
 */
const COHORT_WINDOW = "September 30, 2026";

const LEEANNE_IMG =
  "/photos/lee-anne.jpg";
const LIFESTYLE_IMG =
  "https://cdn.mindandbodyresetcoach.com/blog-images/calming-food-noise-drop-the-food-courtroom.jpg";

/** Build /book URL preserving Meta click IDs + UTMs from the ad click. */
function buildBookHref(): string {
  const base =
    "/book?utm_source=meta&utm_medium=paid&utm_campaign=rt_reclaim&utm_content=invite_book";
  if (typeof window === "undefined") return base;
  try {
    const here = new URLSearchParams(window.location.search);
    const out = new URLSearchParams();
    out.set("utm_source", here.get("utm_source") || "meta");
    out.set("utm_medium", here.get("utm_medium") || "paid");
    out.set("utm_campaign", here.get("utm_campaign") || "rt_reclaim");
    out.set("utm_content", here.get("utm_content") || "invite_book");
    for (const key of ["fbclid", "utm_term", "utm_id"]) {
      const v = here.get(key);
      if (v) out.set(key, v);
    }
    return `/book?${out.toString()}`;
  } catch {
    return base;
  }
}

const RECLAIM_MECHANISM = [
  { letter: "R", word: "Reclaim", desc: "ownership of your body and story" },
  { letter: "E", word: "Empower", desc: "mindset tools that last" },
  { letter: "C", word: "Connect", desc: "to your body's real signals" },
  { letter: "L", word: "Live", desc: "instead of surviving the day" },
  { letter: "A", word: "Align", desc: "habits with your values" },
  { letter: "I", word: "Integrate", desc: "change into real life" },
  { letter: "M", word: "Maintain", desc: "results beyond the 6 weeks" },
];

const OUTCOMES = [
  "Quieter evenings — less 9pm food fight, more peace",
  "A clear plan for midlife cravings (not more willpower)",
  "Tools to interrupt \"start over Monday\" before it starts",
  "Someone in your corner for 6 weeks who knows this work",
];

const FOR_YOU_IF = [
  "You're done with diets and \"just try harder\"",
  "Night cravings or food noise still run the evenings",
  "You're 40+ and want real support, not another solo restart",
  "You're ready for accountability for 6 weeks with a coach",
];

const NOT_FOR_YOU = [
  "You only want a list of rules with no coaching or mindset work",
  "You're only browsing and not open to a coaching commitment",
  "You're not willing to show up for yourself between sessions",
];

const INCLUDED = [
  "6 private 50-minute coaching sessions with Lee Anne",
  "A personalized plan after every session",
  "Tools to quiet food noise and rewire midlife patterns",
  "Habit support (including optional tracking tools when they serve you)",
  "Midlife hormone + habit education for real life",
  "Email support between sessions",
];

/** Real client reviews (also used on homepage). */
const TESTIMONIALS = [
  {
    initial: "C",
    name: "Chrissy O.",
    date: "Dec 2025",
    theme: "Obsessing over food",
    quote:
      "Lee Anne's coaching has changed the way I see myself, and food. I thought obsessing over the next meal was normal. Eating chocolate after every meal was just something I did. The thought of giving up sugar was too scary, so I just existed in the status quo of my busy life. Lee Anne showed me a different way that was do-able and I feel like I've come home to myself. Highly recommend!",
  },
  {
    initial: "N",
    name: "Nicole L.",
    date: "Jan 2026",
    theme: "Feeling like myself again",
    quote:
      "My old strategies for feeling my best were working less and less, and I felt frustrated before finding Lee Anne. Working with her has given me clarity around what was truly holding me back from my health goals. Each session leaves me with practical insights and a stronger ability to work with my mind and body. I feel more supported, informed, and like myself again.",
  },
  {
    initial: "S",
    name: "Sherylee",
    date: "Feb 2026",
    theme: "Ownership of my health",
    quote:
      "Lee Anne's coaching goes beyond typical health advice. She helps women step out of the quick-fix mindset and into a long term approach that supports your physical and mental health. You feel empowered to take ownership of your health in a way that lasts.",
  },
  {
    initial: "M",
    name: "Marianne",
    date: "Aug 2026",
    theme: "They're science, not failure",
    quote:
      "Working with LeeAnne helped me understand that sugar cravings and brain chatter aren't personal failures. They're science. She taught me how to pause, step back, and recognize when my lower brain is running the show, instead of reacting on autopilot. That awareness alone has changed how I make choices and how I feel day to day. I'd recommend LeeAnne for anyone who wants to understand their brain and actually make changes that last.",
  },
  {
    initial: "S",
    name: "Sara Giles",
    date: "",
    theme: "A lifestyle transformation",
    quote:
      "I came in, wanting to reach my health goals and walked away with so much more - balance, confidence, and a healthier mindset. This wasn't another diet; It was a lifestyle transformation. Thank you Lee Anne!",
  },
  {
    initial: "I",
    name: "Isabel Darwin",
    date: "",
    theme: "Greater awareness",
    quote:
      "Lee Anne created a safe space where I felt comfortable exploring challenges and figuring out what needed to change. Her feedback on my weekly food logs helped me connect the dots between my food choices, glucose and ketone readings, and how I was feeling. This gave me a better understanding of what was working and where I could make adjustments. Just as importantly, she helped me recognize the emotional and mindset barriers that were getting in the way, while also helping me see my strengths and approach things differently. I came away with greater awareness, practical ideas, and a better understanding of how to move forward.",
  },
  {
    initial: "A",
    name: "Audrey Schnell",
    date: "",
    theme: "Connect, guide and inspire",
    quote:
      "LeeAnne is not only knowledgeable and caring but has the ability to connect, guide and inspire you to reach your goals. That combination is rare.",
  },
];

function CheckIcon({ className = "text-[#c9a96e]" }: { className?: string }) {
  return (
    <svg
      className={`w-5 h-5 sm:w-6 sm:h-6 mr-3 shrink-0 mt-0.5 ${className}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

function useStripeCheckout() {
  const { trackInitiateCheckout } = useMetaPixel();
  const ga = useGoogleAnalytics();
  const [pendingPlan, setPendingPlan] = useState<"full" | "deposit" | null>(null);

  const createCheckout = trpc.payment.createDepositCheckout.useMutation({
    onSuccess: (data) => {
      if (data.url) {
        toast.info("Opening secure checkout…");
        window.location.href = data.url;
      } else {
        setPendingPlan(null);
        toast.error("Could not open checkout. Please try again.");
      }
    },
    onError: (err) => {
      setPendingPlan(null);
      toast.error(err.message || "Could not start checkout. Please try again.");
    },
  });

  function startCheckout(plan: "full" | "deposit") {
    if (createCheckout.isPending) return;
    setPendingPlan(plan);
    const eventId = generateMetaEventId();
    if (typeof window !== "undefined") {
      sessionStorage.setItem("enroll_checkout_plan", plan);
      sessionStorage.setItem("meta_checkout_event_id", eventId);
    }
    const value = plan === "full" ? PROGRAM.fullPrice : PROGRAM.depositPrice;
    const contentName =
      plan === "full"
        ? "R.E.C.L.A.I.M. Program - Full Payment"
        : "R.E.C.L.A.I.M. Program - Deposit";
    // Browser + CAPI share eventId for dedupe
    trackInitiateCheckout(
      {
        content_name: contentName,
        content_category: "Coaching Program",
        value,
        currency: "USD",
        num_items: 1,
      },
      eventId
    );
    ga.trackInitiateCheckout({
      items: [{ item_name: contentName, price: value, currency: "USD" }],
      value,
      currency: "USD",
    });
    const meta = getMetaParams();
    createCheckout.mutate({
      plan,
      cancelPath: "/reclaim-invite",
      ...meta,
      eventId,
    });
  }

  return {
    startCheckout,
    isPending: createCheckout.isPending,
    pendingPlan,
  };
}

function CtaCard({
  startCheckout,
  isPending,
  pendingPlan,
  onBookClick,
  bookHref,
}: {
  startCheckout: (plan: "full" | "deposit") => void;
  isPending: boolean;
  pendingPlan: "full" | "deposit" | null;
  onBookClick: () => void;
  bookHref: string;
}) {
  return (
    <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-xl border border-gray-100 w-full max-w-md mx-auto">
      <div className="text-center mb-4">
        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-[#fbeee9] text-[#8a5040] border border-[#f0d4c8]">
          First {SPOTS} spots · intro rate
        </span>
      </div>

      <div className="text-center mb-4">
        <p className="text-sm font-semibold text-[#3a5a3a] mb-1">
          6 Habits in 6 Weeks · private coaching
        </p>
        <div className="flex items-baseline justify-center gap-2.5 flex-wrap">
          <span className="text-5xl sm:text-6xl font-playfair font-bold text-[#3a5a3a] leading-none">
            ${PROGRAM.fullPrice}
          </span>
          <span className="text-xl text-gray-400 line-through">${USUAL_PRICE}</span>
        </div>
        <p className="mt-2 text-sm text-gray-600 max-w-xs mx-auto leading-snug">
          Intro rate for the first {SPOTS} women who enroll — or until{" "}
          <strong className="text-[#3a5a3a]">{COHORT_WINDOW}</strong>, whichever comes first.
        </p>
        <p className="mt-1 text-xs text-gray-500">Then full rate returns to ${USUAL_PRICE}.</p>
      </div>

      <ul className="mb-5 space-y-1.5 text-left text-xs sm:text-sm text-gray-600 bg-[#fdfbf7] rounded-xl px-3 py-3 border border-[#f0e8e0]">
        {OUTCOMES.slice(0, 3).map((o) => (
          <li key={o} className="flex gap-2">
            <span className="text-[#c9a96e] font-bold shrink-0">→</span>
            <span>{o}</span>
          </li>
        ))}
      </ul>

      {/* Primary goal = paid enroll */}
      <button
        type="button"
        onClick={() => startCheckout("full")}
        disabled={isPending}
        className="flex w-full min-h-[52px] sm:min-h-[56px] items-center justify-center px-4 text-center text-base sm:text-lg font-bold bg-[#c9a96e] hover:bg-[#b09055] active:bg-[#a08048] disabled:opacity-60 text-white rounded-full transition-colors shadow-md mb-2"
      >
        {isPending && pendingPlan === "full"
          ? "Opening secure checkout…"
          : `Yes — Lock My Intro Spot ($${PROGRAM.fullPrice})`}
      </button>
      <p className="text-center text-xs text-gray-500 mb-3 leading-relaxed px-1">
        Secure Stripe checkout opens next · email collected there
      </p>
      <p className="text-center text-xs text-gray-500 mb-1 leading-relaxed px-1">
        Or hold your seat with ${PROGRAM.depositPrice} today — balance before session one.
      </p>
      <button
        type="button"
        onClick={() => startCheckout("deposit")}
        disabled={isPending}
        className="flex w-full min-h-[44px] items-center justify-center px-4 text-sm font-semibold text-[#3a5a3a] underline underline-offset-2 hover:text-[#c9a96e] disabled:opacity-60 mb-5"
      >
        {isPending && pendingPlan === "deposit"
          ? "Opening checkout…"
          : `Start with $${PROGRAM.depositPrice} deposit →`}
      </button>

      <div className="border-t border-gray-100 pt-5">
        <p className="text-center text-sm text-gray-600 mb-2">Not ready to enroll today?</p>
        <Link
          href={bookHref}
          onClick={onBookClick}
          className="flex w-full min-h-[48px] sm:min-h-[52px] items-center justify-center px-4 text-base font-bold border-2 border-[#3a5a3a] text-[#3a5a3a] hover:bg-[#f4f8f4] active:bg-[#eaf2ea] rounded-full transition-colors"
        >
          Book a Free Fit Call
        </Link>
        <p className="text-center text-xs text-gray-500 mt-2 leading-relaxed px-1">
          30 minutes. If it&apos;s not the right fit, Lee Anne will tell you — no pressure pitch.
        </p>
      </div>

      <ul className="mt-5 space-y-2 text-xs sm:text-sm text-gray-500">
        {[
          "1-on-1 with Lee Anne (not a group program)",
          "Mindset + habits — practical tools that fit real life",
          "Certified life & health coach · women 40+",
          `Only ${SPOTS} intro spots · Stripe secure pay`,
        ].map((line) => (
          <li key={line} className="flex items-start gap-2">
            <span className="text-[#c9a96e] font-bold shrink-0">✓</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ReclaimInviteClient() {
  const { trackViewContent, trackSchedule, trackLead } = useMetaPixel();
  const ga = useGoogleAnalytics();
  const checkout = useStripeCheckout();
  const [bookHref, setBookHref] = useState(
    "/book?utm_source=meta&utm_medium=paid&utm_campaign=rt_reclaim&utm_content=invite_book"
  );

  useEffect(() => {
    captureFbclidFromUrl();
    setBookHref(buildBookHref());
    const eventId = generateMetaEventId();
    if (typeof window !== "undefined") {
      sessionStorage.setItem("meta_reclaim_invite_vc_id", eventId);
    }
    trackViewContent(
      {
        content_name: "R.E.C.L.A.I.M. Retargeting Invite",
        content_category: "Coaching",
        content_type: "product",
        value: PROGRAM.fullPrice,
        currency: "USD",
      },
      eventId
    );
    ga.trackViewContent({
      item_name: "R.E.C.L.A.I.M. Retargeting Invite",
      item_category: "Coaching",
      value: PROGRAM.fullPrice,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onBookClick = () => {
    const eventId = generateMetaEventId();
    trackSchedule(
      {
        content_name: "Discovery Call — from RECLAIM invite",
        content_category: "Coaching",
        value: 0,
        currency: "USD",
      },
      eventId
    );
    trackLead(
      {
        content_name: "Discovery Call CTA — RECLAIM invite",
        content_category: "Coaching",
        value: 0,
        currency: "USD",
      },
      `${eventId}_lead`
    );
    ga.trackLead({
      category: "Coaching",
      label: "RECLAIM Invite Book CTA",
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7]">
      {/* Mobile sticky: paid enroll primary */}
      <div className="fixed bottom-0 inset-x-0 z-50 md:hidden border-t border-gray-200 bg-white/95 backdrop-blur-sm px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.08)] space-y-1.5">
        <button
          type="button"
          onClick={() => checkout.startCheckout("full")}
          disabled={checkout.isPending}
          className="flex w-full min-h-[48px] items-center justify-center text-sm font-bold bg-[#c9a96e] hover:bg-[#b09055] disabled:opacity-60 text-white rounded-full shadow-md px-3 text-center"
        >
          {checkout.isPending && checkout.pendingPlan === "full"
            ? "Opening checkout…"
            : `Lock Intro Spot — $${PROGRAM.fullPrice}`}
        </button>
        <Link
          href={bookHref}
          onClick={onBookClick}
          className="flex w-full min-h-[36px] items-center justify-center text-xs font-semibold text-[#3a5a3a] underline underline-offset-2"
        >
          Or book a free fit call
        </Link>
      </div>

      <main className="flex-1 pt-6 sm:pt-10 md:pt-14 pb-28 md:pb-16 px-4 sm:px-6 md:px-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 sm:w-96 h-72 sm:h-96 bg-[#c9a96e]/10 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 w-64 sm:w-80 h-64 sm:h-80 bg-[#3a5a3a]/5 rounded-full blur-3xl -z-10 -translate-x-1/2 translate-y-1/2" />

        <div className="max-w-6xl mx-auto w-full">
          <div className="flex justify-center md:justify-start mb-6 sm:mb-8">
            <img
              src="/logo-new.jpg"
              alt={BRAND.name}
              className="h-12 sm:h-16 object-contain rounded-xl shadow-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10 lg:gap-14 items-start">
            <div className="max-w-lg mx-auto md:mx-0 text-center md:text-left order-2 md:order-1">
              <div className="inline-block px-3 sm:px-4 py-1.5 rounded-full bg-[#f4f8f4] border border-[#c8dcc8] text-[#3a5a3a] text-xs sm:text-sm font-semibold tracking-wide uppercase mb-4 sm:mb-5 shadow-sm">
                Private coaching · Women 40+
              </div>

              <h1 className="text-[1.75rem] leading-tight sm:text-4xl md:text-5xl font-playfair font-bold text-[#3a5a3a] mb-4 sm:mb-5">
                Stop restarting every Monday.{" "}
                <span className="text-[#c9a96e] italic">Get a coach in your corner.</span>
              </h1>

              {/* Pain → hope → offer (works with or without the free guide) */}
              <p className="text-base sm:text-lg text-gray-700 mb-3 leading-relaxed">
                You already know the loop: good intentions by day, food noise by night, shame by
                morning — then another Monday promise.
              </p>
              <p className="text-base sm:text-lg text-gray-700 mb-3 leading-relaxed">
                It&apos;s not a character flaw. In midlife, hormones, stress, and old thought patterns
                team up. Understanding that is powerful — and our free Midlife Snack Hack guide is a
                great way to start, with tools you can use right away.
              </p>
              <p className="text-base sm:text-lg text-gray-700 mb-6 leading-relaxed">
                <strong>6 Habits in 6 Weeks to Quiet Food Noise</strong> is where lasting change happens: 6 weeks of private
                coaching with {BRAND.coachFullName}. You get a clear system, personalized support, and
                someone in your corner so peace with food and your body becomes how you live — not
                just something you know about.
              </p>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-3 max-w-md mx-auto md:mx-0">
                <div className="rounded-2xl overflow-hidden shadow-md aspect-[3/4] bg-gray-100">
                  <img
                    src={LEEANNE_IMG}
                    alt={`${BRAND.coachFullName}, certified life and health coach`}
                    className="w-full h-full object-cover object-top"
                    width={400}
                    height={533}
                  />
                </div>
                <div className="rounded-2xl overflow-hidden shadow-md aspect-[3/4] bg-gray-100">
                  <img
                    src={LIFESTYLE_IMG}
                    alt="Peace with food and midlife body confidence"
                    className="w-full h-full object-cover"
                    width={400}
                    height={533}
                    loading="lazy"
                  />
                </div>
              </div>
              <p className="text-sm text-gray-600 mb-2 text-center md:text-left">
                <strong className="text-[#3a5a3a]">{BRAND.coachFullName}</strong>
              </p>
              <p className="text-xs sm:text-sm text-gray-500 mb-8 text-center md:text-left leading-relaxed">
                Certified Life Coach · Certified Health Coach · Specializing in women 40+
              </p>

              {/* 2. Outcomes */}
              <p className="text-sm font-semibold text-[#3a5a3a] mb-3 uppercase tracking-wide">
                What you&apos;re working toward
              </p>
              <ul className="space-y-3 mb-8 text-left">
                {OUTCOMES.map((point) => (
                  <li key={point} className="flex items-start text-gray-700">
                    <CheckIcon />
                    <span className="text-sm sm:text-base">{point}</span>
                  </li>
                ))}
              </ul>

              {/* 8. Named mechanism */}
              <p className="text-sm font-semibold text-[#3a5a3a] mb-2 uppercase tracking-wide">
                The 6 habits
              </p>
              <p className="text-sm text-gray-600 mb-4 text-left leading-relaxed">
                Not random tips — a 7-part framework that rewires the{" "}
                <strong className="text-[#3a5a3a]">thought → habit → body</strong> loop:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-8 text-left">
                {RECLAIM_MECHANISM.map((item) => (
                  <div
                    key={item.letter}
                    className="flex items-start gap-2 rounded-lg bg-white/80 border border-gray-100 px-3 py-2"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f4f0e6] text-sm font-bold text-[#c9a96e] font-playfair">
                      {item.letter}
                    </span>
                    <span className="text-sm text-gray-700">
                      <strong className="text-[#3a5a3a]">{item.word}</strong>
                      <span className="text-gray-500"> — {item.desc}</span>
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-sm font-semibold text-[#3a5a3a] mb-3 uppercase tracking-wide">
                This is for you if…
              </p>
              <ul className="space-y-3 mb-8 text-left">
                {FOR_YOU_IF.map((point) => (
                  <li key={point} className="flex items-start text-gray-700">
                    <CheckIcon />
                    <span className="text-sm sm:text-base">{point}</span>
                  </li>
                ))}
              </ul>

              {/* 3. Who it's NOT for */}
              <p className="text-sm font-semibold text-[#8a5040] mb-3 uppercase tracking-wide">
                This is not for you if…
              </p>
              <ul className="space-y-3 mb-8 text-left">
                {NOT_FOR_YOU.map((point) => (
                  <li key={point} className="flex items-start text-gray-600">
                    <span className="text-[#c47a6a] font-bold mr-3 shrink-0 mt-0.5">✕</span>
                    <span className="text-sm sm:text-base">{point}</span>
                  </li>
                ))}
              </ul>

              <p className="text-sm font-semibold text-[#3a5a3a] mb-3 uppercase tracking-wide">
                What&apos;s included
              </p>
              <ul className="space-y-3 text-left mb-2">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-start text-gray-700">
                    <CheckIcon className="text-[#3a5a3a]" />
                    <span className="text-sm sm:text-base">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="order-1 md:order-2 md:sticky md:top-6">
              <CtaCard
                startCheckout={checkout.startCheckout}
                isPending={checkout.isPending}
                pendingPlan={checkout.pendingPlan}
                onBookClick={onBookClick}
                bookHref={bookHref}
              />
            </div>
          </div>

          {/* 1. Social proof — real reviews */}
          <section className="mt-14 sm:mt-20 max-w-4xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-playfair font-bold text-[#3a5a3a] text-center mb-2">
              What women just like you are saying
            </h2>
            <p className="text-center text-sm text-gray-500 mb-8">
              Real clients. Real words. Not stock quotes.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {TESTIMONIALS.map((t) => (
                <div
                  key={t.name}
                  className="rounded-2xl bg-white border border-gray-100 p-5 sm:p-6 shadow-sm flex flex-col"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
                      style={{ background: "oklch(0.38 0.10 148)" }}
                    >
                      {t.initial}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[#3a5a3a]">{t.name}</p>
                      {t.date ? <p className="text-xs text-gray-400">{t.date}</p> : null}
                    </div>
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#c9a96e] mb-2">
                    {t.theme}
                  </p>
                  <p className="text-sm text-gray-600 leading-relaxed flex-1">&ldquo;{t.quote}&rdquo;</p>
                </div>
              ))}
            </div>
          </section>

          {/* FAQ / risk / scarcity rules */}
          <div className="mt-12 sm:mt-16 max-w-3xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-playfair font-bold text-[#3a5a3a] text-center mb-6 sm:mb-8">
              Straight answers
            </h2>
            <div className="space-y-3 sm:space-y-4">
              {[
                {
                  q: `Is the $${PROGRAM.fullPrice} only for the first ${SPOTS}?`,
                  a: `Yes. Intro pricing of $${PROGRAM.fullPrice} is for the first ${SPOTS} women who enroll in this cohort, or until ${COHORT_WINDOW} — whichever comes first. After that, the full rate is $${USUAL_PRICE}.`,
                },
                {
                  q: "Is this a diet program?",
                  a: "No — it's private coaching, not a one-size-fits-all diet. We work on mindset, midlife patterns, and habits. When it's useful, we can also use practical tools (like habit tracking, structure around meals, or light tracking) inside the program and habit tracker — always tailored to you, never food police.",
                },
                {
                  q: "Do I need the free guide first?",
                  a: "No. The free Snack Hack guide is a great way to start if you want tools tonight — but it's not required. 6 Habits in 6 Weeks is for women ready for private coaching and real change over 6 weeks.",
                },
                {
                  q: "What if I'm not sure?",
                  a: "Book a free fit call. Lee Anne will be honest — if 6 Habits in 6 Weeks isn't right for you, she'll say so. No high-pressure pitch.",
                },
                {
                  q: "Can I split the payment?",
                  a: `Yes. Pay $${PROGRAM.fullPrice} in full, or hold your spot with a $${PROGRAM.depositPrice} deposit and pay the remaining $${PROGRAM.balancePrice} before your first session.`,
                },
              ].map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl bg-white border border-gray-100 p-4 sm:p-6 shadow-sm"
                >
                  <h3 className="font-bold text-[#3a5a3a] mb-1.5 sm:mb-2 text-sm sm:text-base">
                    {item.q}
                  </h3>
                  <p className="text-sm sm:text-base text-gray-600 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden md:block mt-14 max-w-md mx-auto">
            <CtaCard
              startCheckout={checkout.startCheckout}
              isPending={checkout.isPending}
              pendingPlan={checkout.pendingPlan}
              onBookClick={onBookClick}
              bookHref={bookHref}
            />
          </div>

          <p className="text-center text-xs text-gray-400 mt-10 sm:mt-12 pb-2">
            © {new Date().getFullYear()} {BRAND.name}
          </p>
        </div>
      </main>
    </div>
  );
}
