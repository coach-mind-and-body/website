"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { FormHoneypot } from "@/components/FormHoneypot";
import { BellyShareCard } from "@/components/belly-quiz/BellyShareCard";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import { getMetaParams, generateMetaEventId } from "@/hooks/useMetaParams";
import { useGoogleAnalytics } from "@/hooks/useGoogleAnalytics";
import { trpc } from "@/lib/trpc";
import {
  BELLY_QUIZ_BRIDGE,
  BELLY_QUIZ_DISCLAIMER,
  BELLY_QUIZ_QUESTIONS,
  BELLY_TYPE_PROFILES,
  OLD_VS_NEW_RULES,
  bellyReportHref,
  bellyResetHref,
  isBellyTypeTag,
  type BellyAnswerLetter,
  type BellyTypeTag,
} from "@shared/bellyQuiz";

const FOREST = "#305927";
const GOLD = "#ca9c4e";
const BLUSH = "#c47a6a";
const CREAM = "#FDFBF7";

type Screen = "start" | "quiz" | "email" | "submitting" | "results";

export default function BellyQuizClient() {
  const submitBellyQuiz = trpc.leadgen.submitBellyQuiz.useMutation();
  const { trackLead } = useMetaPixel();
  const ga = useGoogleAnalytics();

  const [screen, setScreen] = useState<Screen>("start");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<BellyAnswerLetter[]>([]);
  const [selected, setSelected] = useState<BellyAnswerLetter | null>(null);
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [formStartedAt, setFormStartedAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [resultTag, setResultTag] = useState<BellyTypeTag | null>(null);
  const [resultToken, setResultToken] = useState<string | null>(null);

  const progress =
    screen === "start" ? 0 : screen === "quiz" ? Math.round((currentIdx / BELLY_QUIZ_QUESTIONS.length) * 100) : 100;
  const question = BELLY_QUIZ_QUESTIONS[currentIdx];
  const profile = resultTag ? BELLY_TYPE_PROFILES[resultTag] : null;

  const letters = useMemo(() => ["A", "B", "C", "D"], []);

  function handleStart() {
    setScreen("quiz");
    setCurrentIdx(0);
    setAnswers([]);
    setFormStartedAt(Date.now());
  }

  function handleAnswer(letter: BellyAnswerLetter) {
    if (selected) return;
    setSelected(letter);
    const next = [...answers, letter];
    window.setTimeout(() => {
      setSelected(null);
      if (currentIdx + 1 < BELLY_QUIZ_QUESTIONS.length) {
        setAnswers(next);
        setCurrentIdx(currentIdx + 1);
      } else {
        setAnswers(next);
        setScreen("email");
      }
    }, 280);
  }

  async function handleSubmit() {
    if (!firstName.trim()) {
      setError("Please enter your first name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setScreen("submitting");
    const eventId = generateMetaEventId();
    const meta = getMetaParams();
    try {
      const result = await submitBellyQuiz.mutateAsync({
        email,
        firstName: firstName.trim(),
        answers,
        contentName: "Belly Quiz",
        eventSourceUrl: typeof window !== "undefined" ? window.location.href : undefined,
        companyWebsite: honeypot,
        formStartedAt: formStartedAt ?? undefined,
        ...meta,
        eventId,
      });
      if (result.dropped || !result.tag || !isBellyTypeTag(result.tag) || !result.resultToken) {
        setError("Something went wrong. Please try again.");
        setScreen("email");
        return;
      }
      trackLead({ content_name: "Belly Quiz", content_category: "Quiz" }, eventId);
      ga.trackLead({ category: "Lead Generation", label: "Belly Quiz Completion" });
      setResultTag(result.tag);
      setResultToken(result.resultToken);
      setScreen("results");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setScreen("email");
    }
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: CREAM }}>
      <SiteNav />
      <main className="flex-1 py-12 px-4">
        {screen !== "results" ? (
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-8">
              <span
                className="inline-block mb-3 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide"
                style={{ background: "#e8f0e6", color: FOREST }}
              >
                Free Quiz · Women 40+
              </span>
              <h1
                className="font-bold mb-3"
                style={{
                  fontFamily: "'Cormorant Garamond', serif",
                  fontSize: "clamp(2rem, 4vw, 3.1rem)",
                  color: FOREST,
                }}
              >
                Your belly isn't stubborn. It's sending you a message.
              </h1>
              <p className="text-base max-w-2xl mx-auto" style={{ color: "#4a433c" }}>
                Take the 60-second quiz to find out if it's your hormones, stress, gut or food noise, and get your
                first 3 steps free.
              </p>
            </div>

            {screen === "start" ? (
              <div
                className="rounded-3xl overflow-hidden shadow-lg mb-8"
                style={{ background: "white", border: "1px solid #eadfce" }}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ background: FOREST, color: "white" }}>
                        <th className="text-left px-4 py-3 font-semibold">Old Rule</th>
                        <th className="text-left px-4 py-3 font-semibold">New Rule</th>
                      </tr>
                    </thead>
                    <tbody>
                      {OLD_VS_NEW_RULES.map((row) => (
                        <tr key={row.oldRule} className="border-t" style={{ borderColor: "#eadfce" }}>
                          <td className="px-4 py-3" style={{ color: BLUSH }}>
                            {row.oldRule}
                          </td>
                          <td className="px-4 py-3 font-semibold" style={{ color: FOREST }}>
                            {row.newRule}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <div className="rounded-3xl overflow-hidden shadow-xl" style={{ background: "white", border: "1px solid #eadfce" }}>
              <div className="h-1.5 w-full" style={{ background: "#efe6d6" }}>
                <div className="h-full transition-all duration-500" style={{ width: `${progress}%`, background: FOREST }} />
              </div>
              <div className="p-8 md:p-12">
                {screen === "start" ? (
                  <div className="text-center">
                    <div
                      className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
                      style={{ background: "#f4ead4" }}
                    >
                      <Sparkles size={28} style={{ color: GOLD }} />
                    </div>
                    <button
                      type="button"
                      onClick={handleStart}
                      className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-bold text-base"
                      style={{ background: FOREST, color: "white" }}
                    >
                      Find My Belly Type <ArrowRight size={18} />
                    </button>
                    <p className="text-xs mt-4" style={{ color: "#6b625a" }}>
                      8 questions · 60 seconds · for women 40+ · with or without GLP-1s
                    </p>
                  </div>
                ) : null}

                {screen === "quiz" && question ? (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: GOLD }}>
                      Question {currentIdx + 1} of {BELLY_QUIZ_QUESTIONS.length}
                    </p>
                    <h2
                      className="font-bold mb-8"
                      style={{
                        fontFamily: "'Cormorant Garamond', serif",
                        fontSize: "clamp(1.4rem, 2.5vw, 1.9rem)",
                        color: FOREST,
                      }}
                    >
                      {question.prompt}
                    </h2>
                    <div className="space-y-3">
                      {question.options.map((option, index) => {
                        const isSelected = selected === option.letter;
                        return (
                          <button
                            key={option.letter}
                            type="button"
                            onClick={() => handleAnswer(option.letter)}
                            disabled={!!selected}
                            className="w-full text-left px-5 py-4 rounded-xl font-semibold text-sm flex items-center gap-3"
                            style={{
                              background: isSelected ? FOREST : "#f7f3ea",
                              color: isSelected ? "white" : "#2d3328",
                              border: `2px solid ${isSelected ? FOREST : "#e4d8c4"}`,
                            }}
                          >
                            <span
                              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                              style={{
                                background: isSelected ? "rgba(255,255,255,0.2)" : "#efe4cc",
                                color: isSelected ? "white" : FOREST,
                              }}
                            >
                              {letters[index]}
                            </span>
                            {option.text}
                            {isSelected ? <CheckCircle2 size={16} className="ml-auto" /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {screen === "email" ? (
                  <div className="text-center relative">
                    <h2
                      className="font-bold mb-3"
                      style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.9rem", color: FOREST }}
                    >
                      Where should I send your Belly Type?
                    </h2>
                    <p className="text-sm mb-6" style={{ color: "#4a433c" }}>
                      Enter your first name and email to see your result and get your free first 3 steps.
                    </p>
                    <div className="max-w-sm mx-auto space-y-3">
                      <FormHoneypot value={honeypot} onChange={setHoneypot} />
                      <input
                        type="text"
                        value={firstName}
                        onChange={(event) => setFirstName(event.target.value)}
                        placeholder="First name"
                        aria-label="First name"
                        className="w-full px-5 py-4 rounded-xl text-base text-center outline-none"
                        style={{ border: "2px solid #e4d8c4", background: CREAM }}
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        onKeyDown={(event) => event.key === "Enter" && handleSubmit()}
                        placeholder="Email address"
                        aria-label="Email address"
                        className="w-full px-5 py-4 rounded-xl text-base text-center outline-none"
                        style={{ border: `2px solid ${error ? BLUSH : "#e4d8c4"}`, background: CREAM }}
                      />
                      {error ? (
                        <p className="text-xs" style={{ color: BLUSH }}>
                          {error}
                        </p>
                      ) : null}
                      <button
                        type="button"
                        onClick={handleSubmit}
                        className="w-full flex items-center justify-center gap-2 px-8 py-4 rounded-full font-bold"
                        style={{ background: FOREST, color: "white" }}
                      >
                        Show My Belly Type <ArrowRight size={18} />
                      </button>
                      <p className="text-xs" style={{ color: "#6b625a" }}>
                        No spam, ever. Unsubscribe anytime.
                      </p>
                    </div>
                  </div>
                ) : null}

                {screen === "submitting" ? (
                  <div className="text-center py-8">
                    <h2
                      className="font-bold mb-3"
                      style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "1.9rem", color: FOREST }}
                    >
                      Reading your answers...
                    </h2>
                    <p className="italic" style={{ color: "#4a433c" }}>
                      Matching your belly type and first 3 steps.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : profile && resultTag && resultToken ? (
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-6">
              <p className="text-4xl mb-3" aria-hidden="true">
                {profile.emojiPair}
              </p>
              <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: GOLD }}>
                {firstName ? `${firstName}, your Belly Type` : "Your Belly Type"}
              </p>
              <h1
                className="font-bold mb-3"
                style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: "clamp(2rem, 4vw, 3rem)", color: FOREST }}
              >
                {profile.name}
              </h1>
              <p className="text-lg mb-4" style={{ color: "#4a433c" }}>
                {profile.headline}
              </p>
              <p className="text-base leading-relaxed" style={{ color: "#4a433c" }}>
                {profile.description}
              </p>
            </div>

            <div className="rounded-3xl p-6 md:p-8 mb-6" style={{ background: "white", border: "1px solid #eadfce" }}>
              <h2 className="font-bold mb-4" style={{ fontFamily: "'Cormorant Garamond', serif", color: FOREST, fontSize: "1.6rem" }}>
                Your first 3 steps
              </h2>
              <ol className="space-y-3">
                {profile.firstSteps.map((step, index) => (
                  <li key={step} className="flex gap-3 text-sm leading-relaxed" style={{ color: "#2d3328" }}>
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{ background: FOREST, color: "white" }}
                    >
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-3xl p-6 md:p-8 mb-6" style={{ background: "#f4ead4" }}>
              <p className="text-base leading-relaxed" style={{ color: "#2d3328" }}>
                {BELLY_QUIZ_BRIDGE}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
              <Link
                href="/book"
                className="inline-flex items-center justify-center px-6 py-3 rounded-full font-bold"
                style={{ background: FOREST, color: "white" }}
              >
                Book a Free 30-Min Reset Call
              </Link>
              <Link
                href={bellyResetHref(resultTag)}
                className="inline-flex items-center justify-center px-6 py-3 rounded-full font-bold"
                style={{ background: GOLD, color: "white" }}
              >
                Join the Free 5-Day Belly Reset
              </Link>
            </div>
            <p className="text-center mb-6">
              <Link href={bellyReportHref(resultToken)} className="underline font-semibold" style={{ color: FOREST }}>
                Open your printable 7-page Belly Type Report
              </Link>
            </p>

            <BellyShareCard profile={profile} firstName={firstName} />

            <p className="text-xs text-center mt-8" style={{ color: "#6b625a" }}>
              {BELLY_QUIZ_DISCLAIMER}
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
