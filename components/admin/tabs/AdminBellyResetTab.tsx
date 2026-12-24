"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { BELLY_TYPE_LABELS, formatBellyResetRange, type BellyType } from "@shared/bellyReset";

const INK = "oklch(0.20 0.015 50)";
const MUTED = "oklch(0.52 0.015 50)";
const GOLD = "oklch(0.72 0.12 75)";

export function AdminBellyResetTab() {
  const overview = trpc.bellyReset.adminOverview.useQuery();
  const setStart = trpc.bellyReset.adminSetStartDate.useMutation({
    onSuccess: () => {
      toast.success("Challenge start date saved");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const [draftDate, setDraftDate] = useState("");
  const [previewStep, setPreviewStep] = useState(0);
  const [previewType, setPreviewType] = useState<string>("");
  const preview = trpc.bellyReset.adminPreviewEmail.useQuery({
    step: previewStep,
    bellyType: previewType || undefined,
  });

  const startDate = overview.data?.startDate ?? "2027-01-04";
  const dateValue = draftDate || startDate;

  return (
    <div>
      <h2 className="font-bold text-2xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: INK }}>
        5-Day Belly Reset
      </h2>
      <p className="text-sm mb-6 max-w-2xl" style={{ color: MUTED }}>
        Sign-ups from{" "}
        <a href="/belly-reset" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: GOLD }}>
          mindandbodyresetcoach.com/belly-reset
        </a>
        . Emails send from this portal — Day 0 on signup, then Days 1–5 on the challenge dates. Existing contacts are
        never enrolled just because this page deployed.
      </p>

      <div className="rounded-2xl p-5 mb-6 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
          Challenge start date
        </h3>
        <p className="text-sm mb-3" style={{ color: MUTED }}>
          Default is January 4–8, 2027. Day 1 email goes out on the start date. Current window:{" "}
          {formatBellyResetRange(startDate)}.
        </p>
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="date"
            value={dateValue}
            onChange={(e) => setDraftDate(e.target.value)}
            className="h-10 px-3 rounded-lg border"
          />
          <button
            type="button"
            className="h-10 px-4 rounded-full text-sm font-bold text-white"
            style={{ background: GOLD }}
            disabled={setStart.isPending}
            onClick={() => setStart.mutate({ startDate: dateValue })}
          >
            Save start date
          </button>
        </div>
      </div>

      <div className="rounded-2xl p-5 mb-6 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
            Signups
          </h3>
          <span className="text-sm" style={{ color: MUTED }}>
            {overview.data?.signups.length ?? 0} people
          </span>
        </div>
        <div className="space-y-3">
          {overview.data?.signups.map((row) => (
            <div key={row.id} className="rounded-xl border p-3" style={{ borderColor: "oklch(0.93 0.02 50)" }}>
              <div className="font-semibold" style={{ color: INK }}>
                {row.firstName || "Friend"} · {row.email}
              </div>
              <div className="text-xs mt-1" style={{ color: MUTED }}>
                {row.bellyType ? BELLY_TYPE_LABELS[row.bellyType as BellyType] : "No Belly Type"} · tags:{" "}
                {row.tags.join(", ") || "none"}
                {row.fiveForFive ? " · 5-for-5" : ""}
                {row.scoreDay1 != null ? ` · Day 1 ${row.scoreDay1}/25` : ""}
                {row.scoreDay5 != null ? ` · Day 5 ${row.scoreDay5}/25` : ""}
              </div>
            </div>
          ))}
          {overview.data?.signups.length === 0 && <p style={{ color: MUTED }}>No signups yet.</p>}
        </div>
      </div>

      <div className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-3" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
          6-email sequence
        </h3>
        <div className="flex flex-wrap gap-2 mb-4">
          {overview.data?.emails.map((email) => (
            <button
              key={email.step}
              type="button"
              onClick={() => setPreviewStep(email.step)}
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{
                background: previewStep === email.step ? GOLD : "oklch(0.96 0.02 80)",
                color: previewStep === email.step ? "#fff" : INK,
              }}
            >
              {email.step === 0 ? "Day 0 Welcome" : `Day ${email.step}`}
            </button>
          ))}
        </div>
        <label className="text-xs font-bold block mb-2" style={{ color: MUTED }}>
          Preview Belly Type line
        </label>
        <select
          value={previewType}
          onChange={(e) => setPreviewType(e.target.value)}
          className="h-10 px-3 rounded-lg border mb-4"
        >
          <option value="">Generic (no quiz tag)</option>
          {overview.data?.bellyTypes.map((type) => (
            <option key={type} value={type}>
              {BELLY_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        {preview.data && (
          <div>
            <p className="font-semibold mb-2">{preview.data.subject}</p>
            <iframe
              title="Email preview"
              className="w-full min-h-[420px] rounded-xl border bg-white"
              srcDoc={preview.data.html}
            />
          </div>
        )}
      </div>
    </div>
  );
}
