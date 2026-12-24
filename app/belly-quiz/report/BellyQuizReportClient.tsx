"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { trpc } from "@/lib/trpc";
import {
  BELLY_QUIZ_BRIDGE,
  BELLY_QUIZ_DISCLAIMER,
  BELLY_BREAKFASTS,
  BELLY_RECIPES,
  BELLY_TYPE_PROFILES,
  DAILY_3_HABITS,
  DAILY_3_TRACKER_DAYS,
  FULL_PLATE,
  OLD_VS_NEW_RULES,
  bellyResetHref,
} from "@shared/bellyQuiz";

const FOREST = "#305927";
const GOLD = "#ca9c4e";
const CREAM = "#FDFBF7";

function ReportBody() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const query = trpc.leadgen.getBellyQuizResult.useQuery({ token }, { enabled: token.length >= 8 });

  if (!token) {
    return (
      <EmptyReport message="Open this report from your quiz results or the email we sent you." />
    );
  }
  if (query.isLoading) {
    return <EmptyReport message="Opening your Belly Type Report..." />;
  }
  if (!query.data) {
    return <EmptyReport message="We couldn't find that report. Take the quiz to get a fresh one." />;
  }

  const profile = BELLY_TYPE_PROFILES[query.data.tag];
  const firstName = query.data.firstName?.trim() || "Friend";

  return (
    <div className="belly-report mx-auto max-w-3xl px-4 py-10" style={{ color: "#2d3328" }}>
      <style>{`
        @media print {
          nav, footer, .no-print { display: none !important; }
          .belly-report { max-width: none; padding: 0; }
          .report-page { break-after: page; page-break-after: always; min-height: 90vh; }
        }
      `}</style>

      <div className="no-print flex flex-wrap gap-3 justify-end mb-6">
        <button
          type="button"
          onClick={() => window.print()}
          className="px-5 py-2.5 rounded-full text-sm font-bold"
          style={{ background: FOREST, color: "white" }}
        >
          Print / save PDF
        </button>
        <Link href="/belly-quiz" className="px-5 py-2.5 rounded-full text-sm font-bold" style={{ background: GOLD, color: "white" }}>
          Back to the quiz
        </Link>
      </div>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 1 · Mind and Body Reset
        </p>
        <h1 className="font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2.4rem", color: FOREST }}>
          {firstName}'s Belly Type Report
        </h1>
        <p className="text-lg mb-6">{profile.name}</p>
        <h2 className="font-bold mb-3" style={{ color: FOREST }}>
          Old Rule vs New Rule
        </h2>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: FOREST, color: "white" }}>
              <th className="text-left px-3 py-2">Old Rule</th>
              <th className="text-left px-3 py-2">New Rule</th>
            </tr>
          </thead>
          <tbody>
            {OLD_VS_NEW_RULES.map((row) => (
              <tr key={row.oldRule} className="border-t" style={{ borderColor: "#eadfce" }}>
                <td className="px-3 py-2">{row.oldRule}</td>
                <td className="px-3 py-2 font-semibold">{row.newRule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 2 · Your type
        </p>
        <p className="text-4xl mb-3">{profile.emojiPair}</p>
        <h2 className="font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2rem", color: FOREST }}>
          {profile.name}
        </h2>
        <p className="mb-4">{profile.headline}</p>
        <p className="leading-relaxed mb-6">{profile.description}</p>
        <h3 className="font-bold mb-3" style={{ color: FOREST }}>
          Your first 3 steps
        </h3>
        <ol className="list-decimal pl-5 space-y-2">
          {profile.firstSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 3 · Type guide
        </p>
        <h2 className="font-bold mb-4" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2rem", color: FOREST }}>
          The 5 Belly Types
        </h2>
        <div className="space-y-4">
          {Object.values(BELLY_TYPE_PROFILES).map((item) => (
            <div key={item.tag} className="rounded-2xl p-4" style={{ background: item.tag === profile.tag ? "#f4ead4" : CREAM }}>
              <p className="font-bold" style={{ color: FOREST }}>
                {item.emojiPair} {item.name}
              </p>
              <p className="text-sm mt-1">{item.headline}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 4 · Full Plate
        </p>
        <h2 className="font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2rem", color: FOREST }}>
          {FULL_PLATE.title}
        </h2>
        <p className="mb-4">{FULL_PLATE.intro}</p>
        <ul className="space-y-2 mb-8">
          {FULL_PLATE.portions.map((portion) => (
            <li key={portion.label}>
              <strong>{portion.label}.</strong> {portion.detail}
            </li>
          ))}
        </ul>
        <h3 className="font-bold mb-3" style={{ color: FOREST }}>
          5 easy breakfasts · 30g protein / 10g fiber
        </h3>
        <ol className="space-y-3">
          {BELLY_BREAKFASTS.map((item) => (
            <li key={item.name}>
              <strong>{item.name}.</strong> {item.detail}
            </li>
          ))}
        </ol>
      </section>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 5 · Recipes
        </p>
        <h2 className="font-bold mb-4" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2rem", color: FOREST }}>
          2 high-fiber recipes
        </h2>
        {BELLY_RECIPES.map((recipe) => (
          <div key={recipe.name} className="mb-6">
            <h3 className="font-bold" style={{ color: FOREST }}>
              {recipe.name}
            </h3>
            <p className="text-sm mb-2">{recipe.servings}</p>
            <p className="font-semibold text-sm">Ingredients</p>
            <ul className="list-disc pl-5 text-sm mb-2">
              {recipe.ingredients.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="font-semibold text-sm">Steps</p>
            <ol className="list-decimal pl-5 text-sm">
              {recipe.steps.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 6 · Daily 3
        </p>
        <h2 className="font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2rem", color: FOREST }}>
          5-day Daily 3 tracker
        </h2>
        <p className="mb-4">Check each anchor when you do it. Three small wins beat one perfect day.</p>
        <table className="w-full text-sm border" style={{ borderColor: "#eadfce" }}>
          <thead>
            <tr style={{ background: FOREST, color: "white" }}>
              <th className="text-left px-3 py-2">Day</th>
              {DAILY_3_HABITS.map((habit) => (
                <th key={habit} className="text-left px-3 py-2">
                  {habit}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAILY_3_TRACKER_DAYS.map((day) => (
              <tr key={day} className="border-t" style={{ borderColor: "#eadfce" }}>
                <td className="px-3 py-3 font-semibold">Day {day}</td>
                {DAILY_3_HABITS.map((habit) => (
                  <td key={habit} className="px-3 py-3">
                    ☐
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="report-page rounded-3xl p-8 mb-8" style={{ background: "white", border: "1px solid #eadfce" }}>
        <p className="text-xs uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>
          Page 7 · Next steps
        </p>
        <h2 className="font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "2rem", color: FOREST }}>
          You are not just one type
        </h2>
        <p className="leading-relaxed mb-6">{BELLY_QUIZ_BRIDGE}</p>
        <div className="no-print flex flex-col sm:flex-row gap-3 mb-6">
          <Link href="/book" className="inline-flex justify-center px-6 py-3 rounded-full font-bold" style={{ background: FOREST, color: "white" }}>
            Book a Free 30-Min Reset Call
          </Link>
          <Link
            href={bellyResetHref(profile.tag)}
            className="inline-flex justify-center px-6 py-3 rounded-full font-bold"
            style={{ background: GOLD, color: "white" }}
          >
            Join the Free 5-Day Belly Reset
          </Link>
        </div>
        <p className="text-sm">
          Book: mindandbodyresetcoach.com/book
          <br />
          Free 5-Day Belly Reset: mindandbodyresetcoach.com{bellyResetHref(profile.tag)}
        </p>
        <p className="text-xs mt-8" style={{ color: "#6b625a" }}>
          {BELLY_QUIZ_DISCLAIMER}
        </p>
      </section>
    </div>
  );
}

function EmptyReport({ message }: { message: string }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <p className="mb-4">{message}</p>
      <Link href="/belly-quiz" className="underline font-semibold" style={{ color: FOREST }}>
        Take the belly quiz
      </Link>
    </div>
  );
}

export default function BellyQuizReportClient() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: CREAM }}>
      <SiteNav />
      <Suspense fallback={<EmptyReport message="Opening your Belly Type Report..." />}>
        <ReportBody />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
