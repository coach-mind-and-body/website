"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { BELLY_TYPE_LABELS, formatBellyResetRange, formatRampRange, scorecardTotal, type BellyType } from "@shared/bellyReset";
import { AdminChallengeHubPanel } from "./AdminChallengeHubPanel";

const INK = "oklch(0.20 0.015 50)";
const MUTED = "oklch(0.52 0.015 50)";
const GOLD = "oklch(0.72 0.12 75)";

export function AdminBellyResetTab() {
  const overview = trpc.bellyReset.adminOverview.useQuery();
  const setDates = trpc.bellyReset.adminSetDates.useMutation({
    onSuccess: () => {
      toast.success("Dates saved");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const saveGoal = trpc.bellyReset.adminSaveRampGoal.useMutation({
    onSuccess: () => {
      toast.success("Ramp-up goal saved");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const draw = trpc.bellyReset.adminDrawGiveaway.useMutation({
    onSuccess: (winner) => {
      toast.success(`Winner: ${winner.name}`);
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const setRemarketing = trpc.bellyReset.adminSetRemarketing.useMutation({
    onSuccess: () => {
      toast.success("Remarketing setting saved");
      void overview.refetch();
    },
  });
  const sendTest = trpc.bellyReset.adminSendRemarketingTest.useMutation({
    onSuccess: () => toast.success("Test email sent to you"),
    onError: (e) => toast.error(e.message),
  });
  const saveRemarketingEmail = trpc.bellyReset.adminSaveRemarketingEmail.useMutation({
    onSuccess: () => {
      toast.success("Email saved");
      void overview.refetch();
      void remarketingPreview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const saveRemarketingSettings = trpc.bellyReset.adminSaveRemarketingSettings.useMutation({
    onSuccess: () => {
      toast.success("Remarketing settings saved");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const [startDate, setStartDate] = useState("");
  const [rampStart, setRampStart] = useState("");
  const [rampEnd, setRampEnd] = useState("");
  const [previewStep, setPreviewStep] = useState(0);
  const [previewType, setPreviewType] = useState("");
  const [drawDay, setDrawDay] = useState("");
  const [remarketingStep, setRemarketingStep] = useState(0);
  const [appDownloadUrl, setAppDownloadUrl] = useState("");
  const [facebookGroupUrl, setFacebookGroupUrl] = useState("");
  const [kickstartDeadline, setKickstartDeadline] = useState("");
  const preview = trpc.bellyReset.adminPreviewEmail.useQuery({
    step: previewStep,
    bellyType: previewType || undefined,
  });
  const remarketingPreview = trpc.bellyReset.adminPreviewRemarketingEmail.useQuery({ step: remarketingStep });

  const data = overview.data;
  const challengeStart = startDate || data?.startDate || "2027-01-18";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-bold text-2xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: INK }}>
          5-Day Belly Reset
        </h2>
        <p className="text-sm max-w-2xl" style={{ color: MUTED }}>
          Paid $9.99 challenge plus free ramp-up. Emails send from this portal. Deploy never enrolls existing contacts and never turns remarketing on.
        </p>
      </div>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Dates</h3>
        <p className="text-sm mb-3" style={{ color: MUTED }}>
          Challenge default January 18–22, 2027. Ramp-up default January 4–17, 2027. Current challenge: {formatBellyResetRange(data?.startDate ?? "2027-01-18")}. Ramp-up: {formatRampRange(data?.rampStartDate ?? "2027-01-04", data?.rampEndDate ?? "2027-01-17")}.
        </p>
        <div className="flex flex-wrap gap-3 items-center">
          <label className="text-xs">Challenge start<input type="date" value={challengeStart} onChange={(e) => setStartDate(e.target.value)} className="block h-10 px-3 rounded-lg border" /></label>
          <label className="text-xs">Ramp start<input type="date" value={rampStart || data?.rampStartDate || "2027-01-04"} onChange={(e) => setRampStart(e.target.value)} className="block h-10 px-3 rounded-lg border" /></label>
          <label className="text-xs">Ramp end<input type="date" value={rampEnd || data?.rampEndDate || "2027-01-17"} onChange={(e) => setRampEnd(e.target.value)} className="block h-10 px-3 rounded-lg border" /></label>
          <button type="button" className="h-10 px-4 rounded-full text-sm font-bold text-white" style={{ background: GOLD }} onClick={() => setDates.mutate({ startDate: challengeStart, rampStartDate: rampStart || data?.rampStartDate, rampEndDate: rampEnd || data?.rampEndDate })}>
            Save dates
          </button>
        </div>
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-3">Paid signups, scorecards, referrals</h3>
        <div className="space-y-3">
          {data?.signups.map((row) => (
            <div key={row.id} className="rounded-xl border p-3">
              <div className="font-semibold">{row.firstName || "Friend"} · {row.email}</div>
              <div className="text-xs mt-1" style={{ color: MUTED }}>
                {row.paidAt ? "Paid" : "Unpaid"} · {row.bellyType ? BELLY_TYPE_LABELS[row.bellyType as BellyType] : "No Belly Type"} · referrals {row.paidReferrals}
                {row.rewardEarned ? " · reward earned (free challenge or 7-day menu)" : ""}
                {row.scoreDay0 || row.scoreDay1 ? ` · before ${scorecardTotal(row.scoreDay1 ?? row.scoreDay0)}/50` : ""}
                {row.scoreDay5 ? ` · after ${scorecardTotal(row.scoreDay5)}/50` : ""}
              </div>
            </div>
          ))}
          {data?.signups.length === 0 && <p style={{ color: MUTED }}>No paid signups yet.</p>}
        </div>
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-3">Ramp-up daily goals (placeholders until finalized)</h3>
        <div className="space-y-4">
          {data?.rampGoals.map((goal) => (
            <RampGoalEditor key={goal.dayIndex} goal={goal} onSave={(next) => saveGoal.mutate(next)} />
          ))}
        </div>
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-3">Giveaway entries and draws</h3>
        <div className="flex gap-2 mb-3">
          <input type="date" value={drawDay} onChange={(e) => setDrawDay(e.target.value)} className="h-10 px-3 rounded-lg border" />
          <button type="button" className="h-10 px-4 rounded-full text-sm font-bold text-white" style={{ background: GOLD }} onClick={() => drawDay && draw.mutate({ dayDate: drawDay })}>
            Draw random winner
          </button>
        </div>
        {data?.giveawayDraws.map((d) => (
          <p key={d.id} className="text-sm">Draw {String(d.dayDate)}: {d.winnerName} · {d.winnerEmail}</p>
        ))}
        {data?.giveawayEntries.map((e) => (
          <p key={e.id} className="text-xs" style={{ color: MUTED }}>{String(e.dayDate)} · {e.name} · {e.email} · {e.posted}</p>
        ))}
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-3">Challenge emails</h3>
        <div className="flex flex-wrap gap-2 mb-4">
          {data?.emails.map((email) => (
            <button key={email.step} type="button" onClick={() => setPreviewStep(email.step)} className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: previewStep === email.step ? GOLD : "oklch(0.96 0.02 80)", color: previewStep === email.step ? "#fff" : INK }}>
              {email.step === 0 ? "Day 0" : email.step === 6 ? "Post-challenge" : `Day ${email.step}`}
            </button>
          ))}
        </div>
        <select value={previewType} onChange={(e) => setPreviewType(e.target.value)} className="h-10 px-3 rounded-lg border mb-4">
          <option value="">Generic</option>
          {data?.bellyTypes.map((type) => (
            <option key={type} value={type}>{BELLY_TYPE_LABELS[type]}</option>
          ))}
        </select>
        {preview.data && (
          <iframe title="Email preview" className="w-full min-h-[420px] rounded-xl border bg-white" srcDoc={preview.data.html} />
        )}
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">12 Days remarketing</h3>
        <p className="text-sm mb-3" style={{ color: MUTED }}>
          Five emails for 12 Days of Christmas signups on Jan 2, 8, 14, 27, and 29. Default OFF. Nothing sends on deploy. Buyers of the challenge or 6-week program are skipped.
        </p>
        <label className="flex items-center gap-2 text-sm mb-4">
          <input type="checkbox" checked={!!data?.remarketingEnabled} onChange={(e) => setRemarketing.mutate({ enabled: e.target.checked })} />
          Enable remarketing sequence
        </label>
        <div className="grid gap-3 md:grid-cols-3 mb-4">
          <label className="text-xs">App download link
            <input value={appDownloadUrl || data?.appDownloadUrl || ""} onChange={(e) => setAppDownloadUrl(e.target.value)} className="block w-full h-10 px-3 rounded-lg border" placeholder="Leave blank to omit" />
          </label>
          <label className="text-xs">Facebook group link
            <input value={facebookGroupUrl || data?.facebookGroupUrl || ""} onChange={(e) => setFacebookGroupUrl(e.target.value)} className="block w-full h-10 px-3 rounded-lg border" placeholder="Leave blank to omit" />
          </label>
          <label className="text-xs">Kickstart deadline (MT)
            <input value={kickstartDeadline || data?.kickstartDeadline || "2027-01-29T23:59"} onChange={(e) => setKickstartDeadline(e.target.value)} className="block w-full h-10 px-3 rounded-lg border" />
          </label>
        </div>
        <button
          type="button"
          className="h-10 px-4 rounded-full text-sm font-bold text-white mb-5"
          style={{ background: GOLD }}
          onClick={() => saveRemarketingSettings.mutate({
            appDownloadUrl: appDownloadUrl || data?.appDownloadUrl || "",
            facebookGroupUrl: facebookGroupUrl || data?.facebookGroupUrl || "",
            kickstartDeadline: kickstartDeadline || data?.kickstartDeadline || "2027-01-29T23:59",
          })}
        >
          Save links and deadline
        </button>
        <div className="space-y-4">
          {data?.remarketingEmails.map((email) => (
            <button
              key={email.emailKey}
              type="button"
              onClick={() => setRemarketingStep(email.step)}
              className="mr-2 mb-2 rounded-full px-3 py-1 text-xs font-bold"
              style={{ background: remarketingStep === email.step ? GOLD : "oklch(0.96 0.02 80)", color: remarketingStep === email.step ? "#fff" : INK }}
            >
              {email.sendLabel}
            </button>
          ))}
        </div>
        {data?.remarketingEmails.find((email) => email.step === remarketingStep) && (
          <RemarketingEmailEditor
            key={remarketingStep}
            email={data.remarketingEmails.find((email) => email.step === remarketingStep)!}
            previewHtml={remarketingPreview.data?.html ?? ""}
            onSave={(next) => saveRemarketingEmail.mutate(next)}
            onSendTest={() => sendTest.mutate({ step: remarketingStep })}
          />
        )}
      </section>
      <AdminChallengeHubPanel />
    </div>
  );
}

function RemarketingEmailEditor({
  email,
  previewHtml,
  onSave,
  onSendTest,
}: {
  email: {
    step: number;
    sendLabel: string;
    subject: string;
    preview: string;
    body: string;
    ctaLabel: string;
    secondaryCtaLabel: string | null;
  };
  previewHtml: string;
  onSave: (next: { step: number; subject: string; preview: string; body: string; ctaLabel: string; secondaryCtaLabel?: string | null }) => void;
  onSendTest: () => void;
}) {
  const [subject, setSubject] = useState(email.subject);
  const [preview, setPreview] = useState(email.preview);
  const [body, setBody] = useState(email.body);
  const [ctaLabel, setCtaLabel] = useState(email.ctaLabel);
  const [secondaryCtaLabel, setSecondaryCtaLabel] = useState(email.secondaryCtaLabel ?? "");
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <div>
        <p className="text-xs font-bold mb-2">{email.sendLabel}</p>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-lg border mb-2" />
        <input value={preview} onChange={(e) => setPreview(e.target.value)} className="w-full h-10 px-3 rounded-lg border mb-2" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} className="w-full min-h-[280px] px-3 py-2 rounded-lg border mb-2" />
        <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} className="w-full h-10 px-3 rounded-lg border mb-2" />
        <input value={secondaryCtaLabel} onChange={(e) => setSecondaryCtaLabel(e.target.value)} className="w-full h-10 px-3 rounded-lg border mb-2" placeholder="Secondary CTA (optional)" />
        <div className="flex gap-3">
          <button type="button" className="text-sm font-bold" onClick={() => onSave({ step: email.step, subject, preview, body, ctaLabel, secondaryCtaLabel: secondaryCtaLabel || null })}>
            Save email
          </button>
          <button type="button" className="text-sm font-bold" onClick={onSendTest}>
            Send test to me
          </button>
        </div>
      </div>
      <iframe title="12 Days email preview" className="w-full min-h-[520px] rounded-xl border bg-white" srcDoc={previewHtml} />
    </div>
  );
}

function RampGoalEditor({
  goal,
  onSave,
}: {
  goal: { dayIndex: number; subject: string; body: string; weekChallenge: string | null };
  onSave: (next: { dayIndex: number; subject: string; body: string; weekChallenge?: string }) => void;
}) {
  const [subject, setSubject] = useState(goal.subject);
  const [body, setBody] = useState(goal.body);
  const [week, setWeek] = useState(goal.weekChallenge ?? "");
  return (
    <div className="rounded-xl border p-3">
      <p className="text-xs font-bold mb-2">Day {goal.dayIndex} {subject.includes("PLACEHOLDER") ? "· PLACEHOLDER" : ""}</p>
      <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-lg border mb-2" />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} className="w-full min-h-[70px] px-3 py-2 rounded-lg border mb-2" />
      <input value={week} onChange={(e) => setWeek(e.target.value)} className="w-full h-10 px-3 rounded-lg border mb-2" />
      <button type="button" className="text-sm font-bold" onClick={() => onSave({ dayIndex: goal.dayIndex, subject, body, weekChallenge: week })}>Save day {goal.dayIndex}</button>
    </div>
  );
}
