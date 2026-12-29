"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BRAND } from "@shared/brand";
import {
  BELLY_RESET_CLAIM_KEY,
  BELLY_RESET_COPY,
  BELLY_RESET_DAYS,
  BELLY_TYPE_LABELS,
  SCORECARD_PROMPTS,
  emptyCheckins,
  emptyScorecard,
  formatBellyResetRange,
  formatRampRange,
  isFiveForFive,
  parseBellyType,
  parseCheckins,
  scorecardTotal,
  type BellyResetCheckins,
  type Daily3Key,
  type Scorecard,
  type ScorecardKey,
} from "@shared/bellyReset";
import { BELLY_RESET_PRICE_USD, KICKSTART_NAME, RECLAIM_KICKSTART_PRICE, RECLAIM_LIST_PRICE } from "@shared/programPricing";
import { trpc } from "@/lib/trpc";
import { FormHoneypot } from "@/components/FormHoneypot";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import { getMetaParams, generateMetaEventId } from "@/hooks/useMetaParams";
import { useGoogleAnalytics } from "@/hooks/useGoogleAnalytics";
import { toast } from "sonner";

const GREEN = "#305927";
const GOLD = "#ca9c4e";
const CLAY = "#c47a6a";
const CREAM = "#FDFBF7";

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

function ScoreEditor({
  title,
  value,
  onSave,
}: {
  title: string;
  value: Scorecard;
  onSave: (next: Scorecard) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <div>
      <h3 className="font-bold mb-3" style={{ color: GREEN }}>
        {title} {scorecardTotal(draft) != null ? `· ${scorecardTotal(draft)}/50` : ""}
      </h3>
      {SCORECARD_PROMPTS.map((prompt) => (
        <label key={prompt.key} className="block mb-2 text-sm">
          {prompt.label}: {draft[prompt.key]}
          <input
            type="range"
            min={1}
            max={10}
            value={draft[prompt.key]}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, [prompt.key]: Number(e.target.value) }))
            }
            className="w-full"
          />
        </label>
      ))}
      <button
        type="button"
        onClick={() => onSave(draft)}
        className="no-print rounded-full px-4 py-2 text-sm font-bold text-white"
        style={{ background: GREEN }}
      >
        Save {title}
      </button>
    </div>
  );
}

export default function BellyResetClient({
  bellyTypeParam,
  referralParam,
  sessionIdParam,
}: {
  bellyTypeParam?: string | null;
  referralParam?: string | null;
  sessionIdParam?: string | null;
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

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [formStartedAt] = useState(() => Date.now());
  const [claim, setClaim] = useState<Claim | null>(null);
  const [checkins, setCheckins] = useState<BellyResetCheckins>(emptyCheckins);
  const [giveName, setGiveName] = useState("");
  const [giveEmail, setGiveEmail] = useState("");
  const [givePosted, setGivePosted] = useState("");
  const [giveLink, setGiveLink] = useState("");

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
      setEmail(stored.email);
      setFirstName(stored.firstName);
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
    confirmCheckout
      .mutateAsync({ sessionId: sessionIdParam })
      .then((result) => {
        const next = {
          email: email || "",
          firstName: firstName || "",
          claimToken: result.claimToken,
        };
        localStorage.setItem(BELLY_RESET_CLAIM_KEY, JSON.stringify(next));
        setClaim(next);
        toast.success("Payment confirmed. You're in.");
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "We could not confirm payment yet.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionIdParam]);

  const persist = (next: BellyResetCheckins) => {
    setCheckins(next);
    localStorage.setItem("mbr_belly_reset_checkins", JSON.stringify(next));
    if (claim?.claimToken && claim.email) {
      saveCheckins.mutate({ email: claim.email, claimToken: claim.claimToken, checkins: next });
    }
  };

  const toggle = (dayIndex: number, key: Daily3Key) => {
    const next = parseCheckins(checkins);
    next.days[dayIndex] = { ...next.days[dayIndex], [key]: !next.days[dayIndex][key] };
    persist(next);
  };

  async function onPaidSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (!publicState?.checkoutConfigured) {
        toast.error(publicState?.checkoutClosedMessage || "Checkout is closed until Stripe is configured.");
        return;
      }
      const eventId = generateMetaEventId();
      const meta = getMetaParams();
      const result = await checkout.mutateAsync({
        firstName: firstName.trim(),
        email: email.trim(),
        bellyType: bellyType ?? undefined,
        ref: referralParam ?? undefined,
        companyWebsite: honeypot,
        formStartedAt,
        ...meta,
        eventId,
      });
      trackLead({ content_name: "5-Day Belly Reset", content_category: "Lead Generation" }, eventId);
      ga.trackLead({ category: "Lead Generation", label: "5-Day Belly Reset" });
      if (result.url) window.location.href = result.url;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Checkout could not start.");
    }
  }

  async function onRampSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await rampSignup.mutateAsync({
        firstName: firstName.trim(),
        email: email.trim(),
        bellyType: bellyType ?? undefined,
        companyWebsite: honeypot,
        formStartedAt,
      });
      toast.success("You're on the free ramp-up list.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not save ramp-up signup.");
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
      toast.success("You're entered.");
      setGivePosted("");
      setGiveLink("");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not save entry.");
    }
  }

  const five = useMemo(() => isFiveForFive(checkins), [checkins]);
  const before = checkins.scoreDay1 ?? checkins.scoreDay0;
  const after = checkins.scoreDay5;

  return (
    <div className="min-h-screen" style={{ background: CREAM, color: "#2c3328", fontFamily: "'Nunito Sans', sans-serif" }}>
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>
      <header className="px-4 py-6 flex justify-center no-print">
        <img src={BRAND.logoUrl} alt={BRAND.name} className="h-16 w-16 rounded-xl object-contain shadow-sm" />
      </header>
      <main className="px-4 pb-20">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-4 no-print" style={{ color: GOLD }}>
            $9.99 · 5-day challenge · {range}
          </p>
          <h1 className="text-center font-bold leading-[1.12] mb-5" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(2.2rem, 6vw, 3.6rem)", color: GREEN }}>
            {BELLY_RESET_COPY.headline}
          </h1>
          <p className="text-center text-base sm:text-lg leading-relaxed mb-8 max-w-2xl mx-auto" style={{ color: "#4a5546" }}>
            {BELLY_RESET_COPY.subhead}
          </p>
          {bellyType && (
            <p className="text-center text-sm font-semibold mb-8 no-print" style={{ color: CLAY }}>
              Your Belly Type: {BELLY_TYPE_LABELS[bellyType]}
            </p>
          )}

          <section className="rounded-3xl p-6 mb-10 bg-white" style={{ border: "1px solid #eadfce" }}>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
              Free 2-week ramp-up · {rampRange}
            </h2>
            <p className="text-sm mb-4" style={{ color: "#4a5546" }}>
              Free ramp-up signup stays open. Paid challenge members start right away: week 1 water, week 2 movement. Placeholder daily actions stay editable in Admin until Lee Anne and Sara finalize them.
            </p>
            <form onSubmit={onRampSubmit} className="max-w-md space-y-3 relative no-print">
              <FormHoneypot value={honeypot} onChange={setHoneypot} />
              <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]" />
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]" />
              <button type="submit" className="w-full h-12 rounded-full font-bold" style={{ border: `1px solid ${GREEN}`, color: GREEN }}>
                Join the free ramp-up
              </button>
            </form>
          </section>

          <section className="grid gap-4 mb-10">
            {BELLY_RESET_DAYS.map((day) => (
              <article key={day.n} className="rounded-2xl p-5 bg-white" style={{ border: "1px solid #eadfce" }}>
                <p className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: GOLD }}>Day {day.n}</p>
                <p className="text-sm mb-1" style={{ color: CLAY }}>"{day.myth}"</p>
                <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>{day.truth}</h2>
                <p className="text-sm" style={{ color: "#4a5546" }}>Practice: {day.practice}</p>
              </article>
            ))}
          </section>

          <section id="signup" className="rounded-3xl p-6 sm:p-8 mb-10 no-print" style={{ background: "#fff", border: `1px solid ${GOLD}` }}>
            {claim ? (
              <div className="text-center">
                <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
                  You're in, {claim.firstName || "friend"}.
                </h2>
                <p className="text-sm mb-4" style={{ color: "#4a5546" }}>
                  Check your email for the welcome, scorecard, and personal referral link.
                </p>
                <p className="text-center text-sm leading-relaxed" style={{ color: "#4a5546" }}>{BELLY_RESET_COPY.hosts}</p>
              </div>
            ) : (
              <form onSubmit={onPaidSubmit} className="max-w-md mx-auto space-y-3 relative">
                <FormHoneypot value={honeypot} onChange={setHoneypot} />
                <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]" />
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]" />
                <button type="submit" disabled={checkout.isPending} className="w-full h-12 rounded-full font-bold text-white" style={{ background: GOLD }}>
                  {checkout.isPending ? "Opening Stripe…" : BELLY_RESET_COPY.cta}
                </button>
                {!publicState?.checkoutConfigured && (
                  <p className="text-center text-sm" style={{ color: CLAY }}>{publicState?.checkoutClosedMessage}</p>
                )}
                <p className="text-center text-sm leading-relaxed" style={{ color: "#4a5546" }}>{BELLY_RESET_COPY.hosts}</p>
              </form>
            )}
          </section>

          <section id="tracker" className="rounded-3xl p-6 sm:p-8 mb-10 bg-white" style={{ border: "1px solid #eadfce" }}>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-2xl font-bold" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>5-Day Daily 3 Tracker</h2>
                <p className="text-sm mt-1" style={{ color: "#4a5546" }}>Fuel, Move, Reset. Score energy, sleep, cravings, bloating, and mood — not a waist measurement.</p>
              </div>
              <button type="button" onClick={() => window.print()} className="no-print rounded-full px-4 py-2 text-sm font-bold" style={{ border: `1px solid ${GREEN}`, color: GREEN }}>
                Print tracker
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ color: GREEN }}>
                    <th className="text-left py-2">Day</th>
                    <th>Fuel</th>
                    <th>Move</th>
                    <th>Reset</th>
                  </tr>
                </thead>
                <tbody>
                  {BELLY_RESET_DAYS.map((day, i) => (
                    <tr key={day.n} className="border-t" style={{ borderColor: "#eadfce" }}>
                      <td className="py-3 pr-3">
                        <strong>Day {day.n}</strong>
                        <div className="text-xs" style={{ color: "#6b7566" }}>{day.practice}</div>
                      </td>
                      {(["fuel", "move", "reset"] as Daily3Key[]).map((key) => (
                        <td key={key} className="text-center">
                          <input type="checkbox" checked={checkins.days[i]?.[key] ?? false} onChange={() => toggle(i, key)} aria-label={`Day ${day.n} ${key}`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid md:grid-cols-2 gap-6 mt-8">
              <ScoreEditor
                title="Day 0/1 scorecard"
                value={before ?? emptyScorecard()}
                onSave={(score) => persist({ ...parseCheckins(checkins), scoreDay0: score, scoreDay1: score })}
              />
              <ScoreEditor
                title="Day 5 scorecard"
                value={after ?? emptyScorecard()}
                onSave={(score) => persist({ ...parseCheckins(checkins), scoreDay5: score })}
              />
            </div>
            {before && after && (
              <div className="mt-6 text-sm" style={{ color: GREEN }}>
                Before/after: {SCORECARD_PROMPTS.map((p) => `${p.label} ${before[p.key as ScorecardKey]} → ${after[p.key as ScorecardKey]}`).join(" · ")}
              </div>
            )}
            {five && <p className="mt-6 text-sm font-semibold" style={{ color: GREEN }}>5-for-5. You finished the Daily 3 every day.</p>}
          </section>

          <section className="rounded-3xl p-6 mb-10 bg-white no-print" style={{ border: "1px solid #eadfce" }}>
            <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>Giveaways</h2>
            <p className="text-sm mb-4" style={{ color: "#4a5546" }}>{BELLY_RESET_COPY.giveaway}</p>
            <form onSubmit={onGiveaway} className="max-w-md space-y-3">
              <input required value={giveName} onChange={(e) => setGiveName(e.target.value)} placeholder="Name" className="w-full h-12 px-4 rounded-xl border" />
              <input required type="email" value={giveEmail} onChange={(e) => setGiveEmail(e.target.value)} placeholder="Email" className="w-full h-12 px-4 rounded-xl border" />
              <textarea required value={givePosted} onChange={(e) => setGivePosted(e.target.value)} placeholder="What you posted" className="w-full min-h-[80px] px-4 py-3 rounded-xl border" />
              <input value={giveLink} onChange={(e) => setGiveLink(e.target.value)} placeholder="Optional link" className="w-full h-12 px-4 rounded-xl border" />
              <button type="submit" className="w-full h-12 rounded-full font-bold text-white" style={{ background: GOLD }}>Enter today's drawing</button>
            </form>
          </section>

          <section className="rounded-3xl p-6 sm:p-8 mb-10" style={{ background: GREEN, color: "#fff" }}>
            <h2 className="text-2xl font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>Day 5: doors are open</h2>
            <p className="text-sm leading-relaxed mb-5" style={{ color: "#f3efe6" }}>
              {KICKSTART_NAME}: paid challenge participants get 6-week RECLAIM for ${RECLAIM_KICKSTART_PRICE} (list ${RECLAIM_LIST_PRICE.toLocaleString("en-US")}). Applied at checkout from your enrollment.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link href="/book" className="inline-flex items-center justify-center font-bold rounded-full px-6 py-3 text-sm" style={{ background: GOLD, color: "#fff" }}>
                Book a Free 30-Minute Reset Call
              </Link>
              <Link href="/enroll" className="inline-flex items-center justify-center font-bold rounded-full px-6 py-3 text-sm" style={{ background: "#fff", color: GREEN }}>
                See 6-Week RECLAIM
              </Link>
            </div>
          </section>

          <section className="text-sm leading-relaxed space-y-3" style={{ color: "#5b6556" }}>
            <p>{BELLY_RESET_COPY.fullness}</p>
            <p>{BELLY_RESET_COPY.fiberCaution}</p>
            <p>{BELLY_RESET_COPY.medical}</p>
            <p>Challenge price: ${BELLY_RESET_PRICE_USD}. Stripe only.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
