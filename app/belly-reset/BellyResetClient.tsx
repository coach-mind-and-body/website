"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Droplets, Lock, Sparkles } from "lucide-react";
import {
  BELLY_RESET_CLAIM_KEY,
  BELLY_RESET_COPY,
  BELLY_RESET_DAYS,
  BELLY_RESET_DISCOVERIES,
  BELLY_RESET_FAQ,
  BELLY_RESET_FEELINGS,
  BELLY_RESET_INCLUDED,
  BELLY_RESET_TRACK_PREVIEW,
  BELLY_RESET_UTM_KEYS,
  BELLY_TYPE_LABELS,
  emptyCheckins,
  formatBellyResetRange,
  formatRampRange,
  parseBellyResetUtm,
  parseBellyType,
  parseCheckins,
  type BellyResetCheckins,
  type BellyResetUtmParams,
} from "@shared/bellyReset";
import { BELLY_RESET_PRICE_USD } from "@shared/programPricing";
import { trpc } from "@/lib/trpc";
import { FormHoneypot } from "@/components/FormHoneypot";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import { getMetaParams, generateMetaEventId } from "@/hooks/useMetaParams";
import { useGoogleAnalytics } from "@/hooks/useGoogleAnalytics";
import { toast } from "sonner";
import BellyResetMemberHub from "./BellyResetMemberHub";

const GREEN = "#305927";
const GOLD = "#ca9c4e";
const ROSE = "#c47a6a";
const CREAM = "#FDFBF7";

const DAY_PHOTOS = [
  { src: "/belly-reset/belly-reset-day1-fiber.webp", alt: "A woman at a sunlit kitchen table" },
  { src: "/belly-reset/belly-reset-day2-pause.webp", alt: "A woman pausing with a glass of water" },
  { src: "/belly-reset/belly-reset-day3-plate.webp", alt: "A colorful plate of food on a kitchen table" },
  { src: "/belly-reset/belly-reset-day4-walk.webp", alt: "A woman moving through an easy daily routine" },
  { src: "/belly-reset/belly-reset-day5-sleep.webp", alt: "A woman winding down in the evening" },
] as const;

const STORIES = [
  {
    name: "Chrissy O.",
    title: "Obsessing over food",
    quote:
      "Lee Anne's coaching has changed the way I see myself, and food. I thought obsessing over the next meal was normal. Eating chocolate after every meal was just something I did. The thought of giving up sugar was too scary, so I just existed in the status quo of my busy life. Lee Anne showed me a different way that was do-able and I feel like I've come home to myself. Highly recommend!",
  },
  {
    name: "Sherylee",
    title: "Ownership of my health",
    quote:
      "Lee Anne's coaching goes beyond typical health advice. She helps women step out of the quick-fix mindset and into a long term approach that supports your physical and mental health. You feel empowered to take ownership of your health in a way that lasts.",
  },
  {
    name: "Nicole L.",
    title: "Feeling like myself again",
    quote:
      "My old strategies for feeling my best were working less and less, and I felt frustrated before finding Lee Anne. Working with her has given me clarity around what was truly holding me back from my health goals. Each session leaves me with practical insights and a stronger ability to work with my mind and body. I feel more supported, informed, and like myself again.",
  },
] as const;

type Claim = { email: string; firstName: string; claimToken: string; referralCode?: string };

function loadClaim(): Claim | null {
  try {
    const raw = localStorage.getItem(BELLY_RESET_CLAIM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Claim;
    if (!parsed?.email || !parsed?.claimToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

function utmFromLocation(fallback?: BellyResetUtmParams | null): BellyResetUtmParams {
  if (typeof window === "undefined") return parseBellyResetUtm(fallback ?? undefined);
  const params = new URLSearchParams(window.location.search);
  const fromUrl: Record<string, string> = {};
  for (const key of BELLY_RESET_UTM_KEYS) {
    const value = params.get(key);
    if (value) fromUrl[key] = value;
  }
  return parseBellyResetUtm({ ...(fallback ?? {}), ...fromUrl });
}

export default function BellyResetClient({
  bellyTypeParam,
  referralParam,
  sessionIdParam,
  utmParams,
}: {
  bellyTypeParam?: string | null;
  referralParam?: string | null;
  sessionIdParam?: string | null;
  utmParams?: BellyResetUtmParams | null;
}) {
  const bellyType = parseBellyType(bellyTypeParam);
  const { data: publicState } = trpc.bellyReset.publicState.useQuery();
  const checkout = trpc.bellyReset.createCheckout.useMutation();
  const confirmCheckout = trpc.bellyReset.confirmCheckout.useMutation();
  const rampSignup = trpc.bellyReset.signupRamp.useMutation();
  const giveaway = trpc.bellyReset.enterGiveaway.useMutation();
  const saveCheckins = trpc.bellyReset.saveCheckins.useMutation();
  const { trackViewContent, trackLead } = useMetaPixel();
  const ga = useGoogleAnalytics();

  const [warmupFirstName, setWarmupFirstName] = useState("");
  const [warmupEmail, setWarmupEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [formStartedAt] = useState(() => Date.now());
  const [claim, setClaim] = useState<Claim | null>(null);
  const [checkins, setCheckins] = useState<BellyResetCheckins>(emptyCheckins);
  const [giveName, setGiveName] = useState("");
  const [giveEmail, setGiveEmail] = useState("");
  const [givePosted, setGivePosted] = useState("");
  const [giveLink, setGiveLink] = useState("");
  const [warmupJoined, setWarmupJoined] = useState(false);
  const [checkoutPending, setCheckoutPending] = useState(false);

  const startDate = publicState?.startDate ?? "2027-01-18";
  const range = formatBellyResetRange(startDate);
  const rampRange = formatRampRange(publicState?.rampStartDate ?? "2027-01-04", publicState?.rampEndDate ?? "2027-01-17");

  useEffect(() => {
    trackViewContent({
      content_name: "5-Day Belly Reset",
      content_category: "Lead Generation",
      content_type: "product",
    });
    ga.trackViewContent({ item_name: "5-Day Belly Reset", item_category: "Lead Generation" });
    const stored = loadClaim();
    if (stored) {
      setClaim(stored);
      setWarmupEmail(stored.email);
      setWarmupFirstName(stored.firstName);
    }
    try {
      const raw = localStorage.getItem("mbr_belly_reset_checkins");
      if (raw) setCheckins(parseCheckins(raw));
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sessionIdParam) return;
    const analyticsKey = `mbr_belly_reset_purchase_${sessionIdParam}`;
    try {
      if (!sessionStorage.getItem(analyticsKey)) {
        ga.trackLead({ category: "Lead Generation", label: "5-Day Belly Reset" });
        ga.trackPurchase({
          transaction_id: sessionIdParam,
          value: BELLY_RESET_PRICE_USD,
          currency: "USD",
          items: [{ item_name: "5-Day Belly Reset", price: BELLY_RESET_PRICE_USD, currency: "USD" }],
        });
        trackLead({ content_name: "5-Day Belly Reset", content_category: "Lead Generation" });
        sessionStorage.setItem(analyticsKey, "1");
      }
    } catch {
      /* ignore */
    }

    let cancelled = false;
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    (async () => {
      for (let attempt = 0; attempt < 20 && !cancelled; attempt++) {
        try {
          const result = await confirmCheckout.mutateAsync({ sessionId: sessionIdParam });
          if (result.ready) {
            const next = {
              email: result.email,
              firstName: result.firstName,
              claimToken: result.claimToken,
              referralCode: result.referralCode ?? undefined,
            };
            localStorage.setItem(BELLY_RESET_CLAIM_KEY, JSON.stringify(next));
            setClaim(next);
            toast.success("You're in. Welcome to the Belly Reset.");
            return;
          }
        } catch (err: unknown) {
          if (attempt === 19) {
            toast.error(err instanceof Error ? err.message : "We could not confirm payment yet.");
            return;
          }
        }
        await wait(750);
      }
      if (!cancelled) toast.error("Payment received. Refresh in a moment if your tracker is not here yet.");
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionIdParam]);

  const persist = (next: BellyResetCheckins) => {
    setCheckins(next);
    localStorage.setItem("mbr_belly_reset_checkins", JSON.stringify(next));
    if (claim?.claimToken && claim.email) {
      saveCheckins.mutate({ email: claim.email, claimToken: claim.claimToken, checkins: next });
    }
  };

  async function startCheckout() {
    if (checkoutPending || checkout.isPending) return;
    try {
      if (publicState && !publicState.checkoutConfigured) {
        toast.error(publicState.checkoutClosedMessage || BELLY_RESET_COPY.checkoutClosed);
        return;
      }
      setCheckoutPending(true);
      ga.trackInitiateCheckout({
        currency: "USD",
        value: BELLY_RESET_PRICE_USD,
        items: [{ item_name: "5-Day Belly Reset", price: BELLY_RESET_PRICE_USD, currency: "USD" }],
      });
      const eventId = generateMetaEventId();
      const meta = getMetaParams();
      const result = await checkout.mutateAsync({
        bellyType: bellyType ?? undefined,
        ref: referralParam ?? undefined,
        ...utmFromLocation(utmParams),
        ...meta,
        eventId,
      });
      if (result.url) {
        window.location.href = result.url;
        return;
      }
      setCheckoutPending(false);
    } catch (err: unknown) {
      setCheckoutPending(false);
      toast.error(err instanceof Error ? err.message : "Checkout could not start.");
    }
  }

  const paidCtaLabel = checkoutPending || checkout.isPending ? "Opening checkout…" : BELLY_RESET_COPY.cta;

  async function onRampSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await rampSignup.mutateAsync({
        firstName: warmupFirstName.trim(),
        email: warmupEmail.trim(),
        bellyType: bellyType ?? undefined,
        companyWebsite: honeypot,
        formStartedAt,
      });
      setWarmupJoined(true);
      toast.success("You're in. We'll send a small daily note for the free warm-up.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "We couldn't save your warm-up signup. Please try again.");
    }
  }

  async function onGiveaway(e: React.FormEvent) {
    e.preventDefault();
    try {
      await giveaway.mutateAsync({
        name: giveName.trim(),
        email: giveEmail.trim(),
        posted: givePosted.trim(),
        link: giveLink.trim() || undefined,
        companyWebsite: honeypot,
        formStartedAt,
      });
      toast.success("You're entered in today's drawing.");
      setGivePosted("");
      setGiveLink("");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not save your entry. Please try again.");
    }
  }

  const serif = { fontFamily: "'Cormorant Garamond', serif" } as const;

  return (
    <div className="min-h-screen" style={{ background: CREAM, color: "#2c3328", fontFamily: "'Nunito Sans', sans-serif" }}>
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>
      <div className="no-print">
        <SiteNav />
      </div>
      <main className="pb-16">
        <section className="px-4 pt-10 pb-14">
          <div className="max-w-5xl mx-auto grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] uppercase mb-4" style={{ color: GOLD }}>
                ${BELLY_RESET_PRICE_USD} · 5-day challenge · {range}
              </p>
              <h1 className="font-bold leading-[1.12] mb-3" style={{ ...serif, fontSize: "clamp(2.2rem, 6vw, 3.6rem)", color: GREEN }}>
                {BELLY_RESET_COPY.headline}
              </h1>
              <p className="text-2xl italic mb-4" style={{ ...serif, color: ROSE }}>
                {BELLY_RESET_COPY.tagline}
              </p>
              <p className="text-base sm:text-lg leading-relaxed mb-4" style={{ color: "#4a5546" }}>
                {BELLY_RESET_COPY.promise}
              </p>
              <p className="text-base leading-relaxed mb-6" style={{ color: "#4a5546" }}>
                {BELLY_RESET_COPY.subhead}
              </p>
              {bellyType && (
                <p className="text-sm font-semibold mb-6 no-print" style={{ color: ROSE }}>
                  Your Belly Type: {BELLY_TYPE_LABELS[bellyType]}
                </p>
              )}
              <button
                type="button"
                onClick={startCheckout}
                disabled={checkoutPending || checkout.isPending}
                className="no-print inline-flex w-full sm:w-auto items-center justify-center rounded-full px-8 py-3.5 font-bold text-white"
                style={{ background: GOLD }}
              >
                {paidCtaLabel}
              </button>
              <p className="mt-3 text-sm" style={{ color: "#5b6556" }}>
                10 minutes a day · with or without GLP-1s
              </p>
            </div>
            <div className="rounded-3xl overflow-hidden shadow-xl">
              <Image
                src="/photos/lee-anne-sara.jpg"
                alt="Lee Anne Chapman and Sara Graham with fresh produce"
                width={1400}
                height={1280}
                priority
                sizes="(max-width: 1024px) 100vw, 520px"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>
        </section>

        <section className="px-4 py-14" style={{ background: "#fff" }}>
          <div className="max-w-5xl mx-auto grid gap-8 lg:grid-cols-2 lg:items-center">
            <div className="rounded-3xl overflow-hidden">
              <Image
                src="/belly-reset/belly-reset-hero-lifestyle.webp"
                alt="A woman in a sunlit kitchen holding a glass of water"
                width={1152}
                height={864}
                sizes="(max-width: 1024px) 100vw, 480px"
                className="w-full h-[420px] object-cover"
              />
            </div>
            <div>
              <p className="text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
                Who this is for
              </p>
              <h2 className="text-3xl font-bold mb-4" style={{ ...serif, color: GREEN }}>
                For women 45-65 who are doing everything right
              </h2>
              <p className="text-base leading-relaxed mb-4" style={{ color: "#4a5546" }}>
                {BELLY_RESET_COPY.opening}
              </p>
              <p className="text-base leading-relaxed mb-5" style={{ color: "#4a5546" }}>
                Your body changed the rules. Nobody sent you the new rulebook. In five days you'll discover:
              </p>
              <ul className="space-y-3">
                {BELLY_RESET_DISCOVERIES.map((item) => (
                  <li key={item} className="flex gap-3 text-sm sm:text-base leading-relaxed" style={{ color: "#4a5546" }}>
                    <Sparkles size={18} className="mt-0.5 shrink-0" style={{ color: GOLD }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="px-4 py-14">
          <div className="max-w-5xl mx-auto">
            <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
              Five days, five myths
            </p>
            <h2 className="text-center text-3xl font-bold mb-8" style={{ ...serif, color: GREEN }}>
              One myth a day. One small action.
            </h2>
            <div className="grid gap-5">
              {BELLY_RESET_DAYS.map((day, index) => {
                const photo = DAY_PHOTOS[index];
                return (
                  <article key={day.n} className="rounded-2xl overflow-hidden bg-white grid md:grid-cols-[240px_1fr]" style={{ border: "1px solid #eadfce" }}>
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      width={1152}
                      height={864}
                      sizes="(max-width: 768px) 100vw, 240px"
                      className="w-full h-48 md:h-full object-cover"
                    />
                    <div className="p-5 sm:p-6">
                      <p className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: GOLD }}>
                        Day {day.n}
                      </p>
                      <p className="text-lg sm:text-xl font-bold mb-4" style={{ ...serif, color: GREEN }}>
                        "{day.myth}"
                      </p>
                      <button
                        type="button"
                        onClick={startCheckout}
                        disabled={checkoutPending || checkout.isPending}
                        className="no-print inline-flex min-h-11 items-center gap-2 py-2 text-sm font-semibold"
                        style={{ color: GOLD }}
                      >
                        <Lock size={16} aria-hidden="true" className="shrink-0" />
                        <span>{checkoutPending || checkout.isPending ? "Opening checkout…" : BELLY_RESET_COPY.dayUnlock}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-8 text-center">
              <p className="text-sm sm:text-base leading-relaxed mb-5 max-w-2xl mx-auto" style={{ color: "#4a5546" }}>
                {BELLY_RESET_COPY.dayLockCuriosity}
              </p>
              <button
                type="button"
                onClick={startCheckout}
                disabled={checkoutPending || checkout.isPending}
                className="no-print inline-flex w-full sm:w-auto items-center justify-center rounded-full px-8 py-3.5 font-bold text-white"
                style={{ background: GOLD }}
              >
                {paidCtaLabel}
              </button>
            </div>
          </div>
        </section>

        <section className="px-4 py-14" style={{ background: "#fff" }}>
          <div className="max-w-5xl mx-auto">
            <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
              What you get
            </p>
            <h2 className="text-center text-3xl font-bold mb-8" style={{ ...serif, color: GREEN }}>
              Simple days. Real support.
            </h2>
            <div className="rounded-3xl overflow-hidden mb-8">
              <Image
                src="/photos/lee-anne-table.jpg"
                alt="A real coaching conversation at the Mind and Body Reset table"
                width={1400}
                height={933}
                sizes="(max-width: 1024px) 100vw, 960px"
                className="w-full h-56 sm:h-72 object-cover"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {BELLY_RESET_INCLUDED.map((item) => (
                <article key={item.title} className="rounded-2xl p-5" style={{ background: CREAM, border: "1px solid #eadfce" }}>
                  <h3 className="text-lg font-bold mb-2" style={{ ...serif, color: GREEN }}>
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
            <p className="mt-6 text-sm leading-relaxed text-center max-w-2xl mx-auto" style={{ color: "#4a5546" }}>
              {BELLY_RESET_COPY.kickstartPublic}
            </p>
          </div>
        </section>

        <section className="px-4 py-14">
          <div className="max-w-5xl mx-auto">
            <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
              What you'll notice
            </p>
            <h2 className="text-center text-3xl font-bold mb-3" style={{ ...serif, color: GREEN }}>
              Progress is how you feel
            </h2>
            <p className="text-center text-sm sm:text-base leading-relaxed mb-8 max-w-2xl mx-auto" style={{ color: "#4a5546" }}>
              Members tick the Daily 3 and check in on energy, sleep, cravings, bloating, and mood. No tape measure. Just a kinder look at the week.
            </p>
            <div className="grid gap-4 sm:grid-cols-3 mb-6">
              {BELLY_RESET_TRACK_PREVIEW.map((item) => (
                <article key={item.title} className="rounded-2xl p-5 bg-white text-center" style={{ border: "1px solid #eadfce" }}>
                  <h3 className="text-xl font-bold mb-2" style={{ ...serif, color: GREEN }}>
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {BELLY_RESET_FEELINGS.map((feeling) => (
                <span
                  key={feeling}
                  className="rounded-full px-4 py-2 text-sm font-semibold"
                  style={{ background: "#f4ead6", color: GREEN }}
                >
                  {feeling}
                </span>
              ))}
            </div>
          </div>
        </section>

        {claim && (
          <div className="px-4">
            <div className="max-w-3xl mx-auto">
              <BellyResetMemberHub firstName={claim.firstName} checkins={checkins} onChange={persist} />
            </div>
          </div>
        )}

        <section id="signup" className="px-4 py-14 no-print">
          <div className="max-w-xl mx-auto rounded-3xl p-6 sm:p-8" style={{ background: "#fff", border: `1px solid ${GOLD}` }}>
            {claim ? (
              <div className="text-center">
                <h2 className="text-2xl font-bold mb-2" style={{ ...serif, color: GREEN }}>
                  Your spot is saved.
                </h2>
                <p className="text-sm mb-4" style={{ color: "#4a5546" }}>
                  Your tracker is above. We'll see you for the challenge, {range}.
                </p>
                <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                  {BELLY_RESET_COPY.hosts}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-2xl font-bold text-center mb-2" style={{ ...serif, color: GREEN }}>
                  Save your spot
                </h2>
                <p className="text-sm text-center mb-4" style={{ color: "#4a5546" }}>
                  {range} · ${BELLY_RESET_PRICE_USD}
                </p>
                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={checkoutPending || checkout.isPending}
                  className="w-full h-12 rounded-full font-bold text-white"
                  style={{ background: GOLD }}
                >
                  {paidCtaLabel}
                </button>
                {publicState && !publicState.checkoutConfigured && publicState.checkoutClosedMessage && (
                  <p className="text-center text-sm" style={{ color: ROSE }}>{publicState.checkoutClosedMessage}</p>
                )}
                <p className="text-center text-sm leading-relaxed" style={{ color: "#4a5546" }}>{BELLY_RESET_COPY.hosts}</p>
              </div>
            )}
          </div>
        </section>

        <section className="px-4 py-14" style={{ background: "#fff" }}>
          <div className="max-w-5xl mx-auto grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
                Free warm-up · {rampRange}
              </p>
              <h2 className="text-3xl font-bold mb-4" style={{ ...serif, color: GREEN }}>
                {BELLY_RESET_COPY.warmupTitle}
              </h2>
              <p className="text-base leading-relaxed mb-4" style={{ color: "#4a5546" }}>
                {BELLY_RESET_COPY.warmupBody}
              </p>
              <p className="text-sm leading-relaxed mb-6 flex items-start gap-2" style={{ color: "#4a5546" }}>
                <Droplets size={18} className="mt-0.5 shrink-0" style={{ color: GOLD }} />
                <span>Challenge members can start the warm-up as soon as they join. Week 1 is water. Week 2 is movement.</span>
              </p>
              {warmupJoined ? (
                <p className="text-sm font-semibold" style={{ color: GREEN }}>
                  You're on the warm-up list. Watch your inbox for a small daily note.
                </p>
              ) : (
                <form onSubmit={onRampSubmit} className="max-w-md space-y-3 relative no-print">
                  <FormHoneypot value={honeypot} onChange={setHoneypot} />
                  <label className="block text-sm font-semibold" htmlFor="warmup-first-name">First name</label>
                  <input id="warmup-first-name" required value={warmupFirstName} onChange={(e) => setWarmupFirstName(e.target.value)} aria-label="First name" className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]" />
                  <label className="block text-sm font-semibold" htmlFor="warmup-email">Email address</label>
                  <input id="warmup-email" required type="email" value={warmupEmail} onChange={(e) => setWarmupEmail(e.target.value)} aria-label="Email address" className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]" />
                  <button type="submit" className="w-full h-12 rounded-full font-bold" style={{ border: `1px solid ${GREEN}`, color: GREEN }}>
                    Join the free warm-up
                  </button>
                </form>
              )}
            </div>
            <div className="rounded-3xl overflow-hidden">
              <Image
                src="/photos/consult.jpg"
                alt="Hands filling out a Mind and Body Reset consult form"
                width={1400}
                height={933}
                sizes="(max-width: 1024px) 100vw, 480px"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>
        </section>

        <section className="px-4 py-14">
          <div className="max-w-5xl mx-auto">
            <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
              Your coaches
            </p>
            <h2 className="text-center text-3xl font-bold mb-8" style={{ ...serif, color: GREEN }}>
              Meet Lee Anne Chapman and Sara Graham
            </h2>
            <div className="grid gap-6 md:grid-cols-2">
              <article className="rounded-3xl overflow-hidden bg-white" style={{ border: "1px solid #eadfce" }}>
                <Image
                  src="/photos/lee-anne.jpg"
                  alt="Lee Anne Chapman"
                  width={1200}
                  height={1800}
                  sizes="(max-width: 768px) 100vw, 480px"
                  className="w-full h-80 object-cover object-top"
                />
                <div className="p-6">
                  <h3 className="text-2xl font-bold mb-1" style={{ ...serif, color: GREEN }}>
                    Lee Anne Chapman
                  </h3>
                  <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: GOLD }}>
                    Certified Mind & Body Coach
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                    Lee Anne specializes in menopause, hormone health, and metabolic reset. After uncovering her own insulin resistance, she now helps women feel like themselves again, without another diet.
                  </p>
                </div>
              </article>
              <article className="rounded-3xl overflow-hidden bg-white" style={{ border: "1px solid #eadfce" }}>
                <Image
                  src="/photos/sara.jpg"
                  alt="Sara Graham, certified Mind and Body coach"
                  width={1400}
                  height={933}
                  sizes="(max-width: 768px) 100vw, 480px"
                  className="w-full h-80 object-cover object-[78%_center]"
                />
                <div className="p-6">
                  <h3 className="text-2xl font-bold mb-1" style={{ ...serif, color: GREEN }}>
                    Sara Graham
                  </h3>
                  <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: GOLD }}>
                    Certified Mind & Body Coach
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                    Sara helps women find balance with food, weight, and energy in real life. Real tools, no extremes, and no pressure to be perfect.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="px-4 py-14" style={{ background: "#fff" }}>
          <div className="max-w-5xl mx-auto">
            <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-3" style={{ color: GOLD }}>
              From women we've coached
            </p>
            <h2 className="text-center text-3xl font-bold mb-8" style={{ ...serif, color: GREEN }}>
              Kind words from real clients
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {STORIES.map((story) => (
                <blockquote key={story.name} className="rounded-2xl p-5" style={{ background: CREAM, border: "1px solid #eadfce" }}>
                  <p className="text-sm font-bold mb-2" style={{ color: GREEN }}>
                    {story.title}
                  </p>
                  <p className="text-sm leading-relaxed mb-4" style={{ color: "#4a5546" }}>
                    "{story.quote}"
                  </p>
                  <footer className="text-xs font-bold" style={{ color: GOLD }}>
                    {story.name}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-14">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-center text-3xl font-bold mb-8" style={{ ...serif, color: GREEN }}>
              Questions, answered kindly
            </h2>
            <div className="space-y-4">
              {BELLY_RESET_FAQ.map((item) => (
                <article key={item.q} className="rounded-2xl p-5 bg-white" style={{ border: "1px solid #eadfce" }}>
                  <h3 className="font-bold mb-2" style={{ color: GREEN }}>
                    {item.q}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                    {item.a}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-14 no-print" style={{ background: GREEN, color: "#fff" }}>
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-3" style={serif}>
              Ready to find out what's really behind your belly?
            </h2>
            <p className="text-sm leading-relaxed mb-6" style={{ color: "#f3efe6" }}>
              Five days. Ten minutes a day. {range}. ${BELLY_RESET_PRICE_USD}.
            </p>
            <button
              type="button"
              onClick={startCheckout}
              disabled={checkoutPending || checkout.isPending}
              className="inline-flex items-center justify-center rounded-full px-8 py-3.5 font-bold"
              style={{ background: GOLD, color: "#fff" }}
            >
              {paidCtaLabel}
            </button>
            <p className="mt-5 text-sm">
              <Link href="/book" className="underline" style={{ color: "#f3efe6" }}>
                Or book a free 30-minute Reset Call
              </Link>
            </p>
          </div>
        </section>

        <section className="px-4 py-14 no-print">
          <div className="max-w-xl mx-auto rounded-3xl p-6 bg-white" style={{ border: "1px solid #eadfce" }}>
            <h2 className="text-2xl font-bold mb-2" style={{ ...serif, color: GREEN }}>
              Daily prize drawings
            </h2>
            <p className="text-sm mb-4" style={{ color: "#4a5546" }}>{BELLY_RESET_COPY.giveaway}</p>
            <form onSubmit={onGiveaway} className="space-y-3 relative">
              <FormHoneypot value={honeypot} onChange={setHoneypot} />
              <label className="block text-sm font-semibold" htmlFor="give-name">Name</label>
              <input id="give-name" required value={giveName} onChange={(e) => setGiveName(e.target.value)} aria-label="Name" className="w-full h-12 px-4 rounded-xl border" />
              <label className="block text-sm font-semibold" htmlFor="give-email">Email</label>
              <input id="give-email" required type="email" value={giveEmail} onChange={(e) => setGiveEmail(e.target.value)} aria-label="Email" className="w-full h-12 px-4 rounded-xl border" />
              <label className="block text-sm font-semibold" htmlFor="give-posted">What you posted</label>
              <textarea id="give-posted" required value={givePosted} onChange={(e) => setGivePosted(e.target.value)} aria-label="What you posted" className="w-full min-h-[80px] px-4 py-3 rounded-xl border" />
              <label className="block text-sm font-semibold" htmlFor="give-link">Optional link</label>
              <input id="give-link" value={giveLink} onChange={(e) => setGiveLink(e.target.value)} aria-label="Optional link" className="w-full h-12 px-4 rounded-xl border" />
              <button type="submit" className="w-full h-12 rounded-full font-bold text-white" style={{ background: GOLD }}>
                Enter today's drawing
              </button>
            </form>
          </div>
        </section>

        <section className="px-4 pb-16">
          <div className="max-w-3xl mx-auto text-sm leading-relaxed space-y-3" style={{ color: "#5b6556" }}>
            <p>{BELLY_RESET_COPY.fullness}</p>
            <p>{BELLY_RESET_COPY.fiberCaution}</p>
            <p>{BELLY_RESET_COPY.medical}</p>
            <p>
              Questions? Visit our{" "}
              <Link href="/disclaimer" className="underline">
                disclaimer
              </Link>
              .
            </p>
          </div>
        </section>
      </main>
      <div className="no-print">
        <SiteFooter hideStaffLink />
      </div>
    </div>
  );
}
