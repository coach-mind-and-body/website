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
  formatBellyResetRange,
  isFiveForFive,
  parseBellyType,
  parseCheckins,
  type BellyResetCheckins,
  type Daily3Key,
} from "@shared/bellyReset";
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

type Claim = { email: string; firstName: string; claimToken: string };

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

function ScoreRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="mb-3">
      <p className="text-sm mb-1" style={{ color: GREEN }}>
        {label}
      </p>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className="w-9 h-9 rounded-full text-sm font-bold"
            style={{
              background: value === n ? GREEN : "#fff",
              color: value === n ? "#fff" : GREEN,
              border: `1px solid ${GREEN}`,
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function BellyResetClient({ bellyTypeParam }: { bellyTypeParam?: string | null }) {
  const bellyType = parseBellyType(bellyTypeParam);
  const { data: publicState } = trpc.bellyReset.publicState.useQuery();
  const signup = trpc.bellyReset.signup.useMutation();
  const saveCheckins = trpc.bellyReset.saveCheckins.useMutation();
  const { trackViewContent, trackLead } = useMetaPixel();
  const ga = useGoogleAnalytics();

  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [formStartedAt] = useState(() => Date.now());
  const [claim, setClaim] = useState<Claim | null>(null);
  const [checkins, setCheckins] = useState<BellyResetCheckins>(emptyCheckins);
  const [day1Scores, setDay1Scores] = useState<number[]>([3, 3, 3, 3, 3]);
  const [day5Scores, setDay5Scores] = useState<number[]>([3, 3, 3, 3, 3]);

  const startDate = publicState?.startDate ?? "2027-01-04";
  const range = formatBellyResetRange(startDate);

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

  const persist = (next: BellyResetCheckins) => {
    setCheckins(next);
    localStorage.setItem("mbr_belly_reset_checkins", JSON.stringify(next));
    if (claim?.claimToken) {
      saveCheckins.mutate({
        email: claim.email,
        claimToken: claim.claimToken,
        checkins: next,
      });
    }
  };

  const toggle = (dayIndex: number, key: Daily3Key) => {
    const next = parseCheckins(checkins);
    next.days[dayIndex] = { ...next.days[dayIndex], [key]: !next.days[dayIndex][key] };
    persist(next);
  };

  const saveScore = (which: "scoreDay1" | "scoreDay5", scores: number[]) => {
    const total = scores.reduce((sum, n) => sum + n, 0);
    persist({ ...parseCheckins(checkins), [which]: total });
    toast.success(which === "scoreDay1" ? "Day 1 score saved" : "Day 5 score saved");
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const eventId = generateMetaEventId();
      const meta = getMetaParams();
      const result = await signup.mutateAsync({
        firstName: firstName.trim(),
        email: email.trim(),
        bellyType: bellyType ?? undefined,
        companyWebsite: honeypot,
        formStartedAt,
        ...meta,
        eventId,
      });
      trackLead({ content_name: "5-Day Belly Reset", content_category: "Lead Generation" }, eventId);
      ga.trackLead({ category: "Lead Generation", label: "5-Day Belly Reset" });
      if (result.claimToken) {
        const next = { email: email.trim().toLowerCase(), firstName: firstName.trim(), claimToken: result.claimToken };
        localStorage.setItem(BELLY_RESET_CLAIM_KEY, JSON.stringify(next));
        setClaim(next);
      }
      toast.success("You're in. Check your email for the 60-second scorecard.");
      document.getElementById("tracker")?.scrollIntoView({ behavior: "smooth" });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  const five = useMemo(() => isFiveForFive(checkins), [checkins]);

  return (
    <div className="min-h-screen" style={{ background: CREAM, color: "#2c3328", fontFamily: "'Nunito Sans', sans-serif" }}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
        }
      `}</style>

      <header className="px-4 py-6 flex justify-center no-print">
        <img src={BRAND.logoUrl} alt={BRAND.name} className="h-16 w-16 rounded-xl object-contain shadow-sm" />
      </header>

      <main className="px-4 pb-20">
        <div className="max-w-3xl mx-auto">
          <p className="text-center text-xs font-bold tracking-[0.18em] uppercase mb-4 no-print" style={{ color: GOLD }}>
            Free 5-day challenge · {range}
          </p>
          <h1
            className="text-center font-bold leading-[1.12] mb-5"
            style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(2.2rem, 6vw, 3.6rem)", color: GREEN }}
          >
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

          <section className="grid gap-4 mb-10">
            {BELLY_RESET_DAYS.map((day) => (
              <article
                key={day.n}
                className="rounded-2xl p-5 bg-white"
                style={{ border: "1px solid #eadfce" }}
              >
                <p className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: GOLD }}>
                  Day {day.n}
                </p>
                <p className="text-sm mb-1" style={{ color: CLAY }}>
                  "{day.myth}"
                </p>
                <h2 className="text-xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
                  {day.truth}
                </h2>
                <p className="text-sm" style={{ color: "#4a5546" }}>
                  Practice: {day.practice}
                </p>
              </article>
            ))}
          </section>

          <section
            id="signup"
            className="rounded-3xl p-6 sm:p-8 mb-10 no-print"
            style={{ background: "#fff", border: `1px solid ${GOLD}` }}
          >
            {claim ? (
              <div className="text-center">
                <h2 className="text-2xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
                  You're in, {claim.firstName || "friend"}.
                </h2>
                <p className="text-sm mb-4" style={{ color: "#4a5546" }}>
                  Check your email for the welcome and 60-second scorecard. Then use the Daily 3 tracker below.
                </p>
                <p className="text-center text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                  {BELLY_RESET_COPY.hosts}
                </p>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="max-w-md mx-auto space-y-3 relative">
                <FormHoneypot value={honeypot} onChange={setHoneypot} />
                <input
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]"
                  style={{ borderColor: "#eadfce" }}
                />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full h-12 px-4 rounded-xl border bg-[#FDFBF7]"
                  style={{ borderColor: "#eadfce" }}
                />
                <button
                  type="submit"
                  disabled={signup.isPending}
                  className="w-full h-12 rounded-full font-bold text-white"
                  style={{ background: GOLD }}
                >
                  {signup.isPending ? "Saving your spot…" : BELLY_RESET_COPY.cta}
                </button>
                <p className="text-center text-sm leading-relaxed" style={{ color: "#4a5546" }}>
                  {BELLY_RESET_COPY.hosts}
                </p>
              </form>
            )}
          </section>

          <section id="tracker" className="rounded-3xl p-6 sm:p-8 mb-10 bg-white" style={{ border: "1px solid #eadfce" }}>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-2xl font-bold" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
                  5-Day Daily 3 Tracker
                </h2>
                <p className="text-sm mt-1" style={{ color: "#4a5546" }}>
                  Fuel, Move, Reset. Check them off or print this page. Day 1 and Day 5 use the same scorecard.
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print rounded-full px-4 py-2 text-sm font-bold"
                style={{ border: `1px solid ${GREEN}`, color: GREEN }}
              >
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
                        <div className="text-xs" style={{ color: "#6b7566" }}>
                          {day.practice}
                        </div>
                      </td>
                      {(["fuel", "move", "reset"] as Daily3Key[]).map((key) => (
                        <td key={key} className="text-center">
                          <input
                            type="checkbox"
                            checked={checkins.days[i]?.[key] ?? false}
                            onChange={() => toggle(i, key)}
                            aria-label={`Day ${day.n} ${key}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid md:grid-cols-2 gap-6 mt-8">
              <div>
                <h3 className="font-bold mb-3" style={{ color: GREEN }}>
                  Day 1 scorecard {checkins.scoreDay1 != null ? `· ${checkins.scoreDay1}/25` : ""}
                </h3>
                {SCORECARD_PROMPTS.map((prompt, i) => (
                  <ScoreRow
                    key={prompt}
                    label={prompt}
                    value={day1Scores[i]}
                    onChange={(n) => setDay1Scores((prev) => prev.map((v, idx) => (idx === i ? n : v)))}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => saveScore("scoreDay1", day1Scores)}
                  className="no-print rounded-full px-4 py-2 text-sm font-bold text-white"
                  style={{ background: GREEN }}
                >
                  Save Day 1 score
                </button>
              </div>
              <div>
                <h3 className="font-bold mb-3" style={{ color: GREEN }}>
                  Day 5 scorecard {checkins.scoreDay5 != null ? `· ${checkins.scoreDay5}/25` : ""}
                </h3>
                {SCORECARD_PROMPTS.map((prompt, i) => (
                  <ScoreRow
                    key={`d5-${prompt}`}
                    label={prompt}
                    value={day5Scores[i]}
                    onChange={(n) => setDay5Scores((prev) => prev.map((v, idx) => (idx === i ? n : v)))}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => saveScore("scoreDay5", day5Scores)}
                  className="no-print rounded-full px-4 py-2 text-sm font-bold text-white"
                  style={{ background: GREEN }}
                >
                  Save Day 5 score
                </button>
              </div>
            </div>
            {five && (
              <p className="mt-6 text-sm font-semibold" style={{ color: GREEN }}>
                5-for-5. You finished the Daily 3 every day.
              </p>
            )}
          </section>

          <section className="rounded-3xl p-6 sm:p-8 mb-10" style={{ background: GREEN, color: "#fff" }}>
            <h2 className="text-2xl font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
              Day 5: doors are open
            </h2>
            <p className="text-sm leading-relaxed mb-5" style={{ color: "#f3efe6" }}>
              If these five days helped you see the pattern, the next step is a conversation. No shame, no restriction,
              no starting over on Monday.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/book"
                className="inline-flex items-center justify-center font-bold rounded-full px-6 py-3 text-sm"
                style={{ background: GOLD, color: "#fff" }}
              >
                Book a Free 30-Minute Reset Call
              </Link>
              <Link
                href="/reclaim"
                className="inline-flex items-center justify-center font-bold rounded-full px-6 py-3 text-sm"
                style={{ background: "#fff", color: GREEN }}
              >
                See 6-Week RECLAIM
              </Link>
            </div>
          </section>

          <section className="text-sm leading-relaxed space-y-3" style={{ color: "#5b6556" }}>
            <p>{BELLY_RESET_COPY.fullness}</p>
            <p>{BELLY_RESET_COPY.fiberCaution}</p>
            <p>{BELLY_RESET_COPY.medical}</p>
          </section>
        </div>
      </main>
    </div>
  );
}
