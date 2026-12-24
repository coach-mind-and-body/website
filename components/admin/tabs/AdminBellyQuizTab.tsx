"use client";

import { trpc } from "@/lib/trpc";
import { BELLY_TYPE_PROFILES, isBellyTypeTag } from "@shared/bellyQuiz";

const ink = "oklch(0.20 0.015 50)";
const muted = "oklch(0.52 0.015 50)";
const gold = "oklch(0.72 0.12 75)";

export function AdminBellyQuizTab() {
  const leads = trpc.leadgen.adminListBellyQuiz.useQuery();
  const sequence = trpc.leadgen.adminBellyQuizSequence.useQuery();

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="font-bold text-2xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: ink }}>
            Belly Quiz Leads
          </h2>
          <p className="text-sm max-w-xl" style={{ color: muted }}>
            Sign-ups from{" "}
            <a href="/belly-quiz" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: gold }}>
              /belly-quiz
            </a>
            . Each new lead is saved with a Belly Type tag and enrolled in the 5-email /book bridge. Existing contacts
            are never emailed just because this page deployed.
          </p>
        </div>
        <div className="rounded-xl px-5 py-4 text-center" style={{ background: "oklch(1 0 0)", minWidth: "140px" }}>
          <div className="text-3xl font-bold" style={{ fontFamily: "'Cormorant Garamond', serif", color: ink }}>
            {leads.data?.length ?? 0}
          </div>
          <div className="text-xs mt-1" style={{ color: muted }}>
            Quiz leads in DB
          </div>
        </div>
      </div>

      <div className="rounded-xl p-4 mb-6" style={{ background: "oklch(1 0 0)" }}>
        <h3 className="font-bold mb-3" style={{ color: ink }}>
          5-email /book bridge
        </h3>
        <ol className="space-y-2 text-sm" style={{ color: muted }}>
          {(sequence.data ?? []).map((step) => (
            <li key={step.day}>
              <strong style={{ color: ink }}>{step.title}.</strong> {step.subject}
            </li>
          ))}
        </ol>
      </div>

      {leads.data && leads.data.length > 0 ? (
        <div className="space-y-3">
          {leads.data.map((lead) => {
            const profile = isBellyTypeTag(lead.bellyType) ? BELLY_TYPE_PROFILES[lead.bellyType] : null;
            return (
              <div key={lead.id} className="p-4 rounded-xl" style={{ background: "oklch(1 0 0)" }}>
                <p className="font-semibold text-sm mb-1" style={{ color: ink }}>
                  {lead.firstName?.trim() || "—"}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: muted }}>
                  <a href={`mailto:${lead.email}`} className="underline" style={{ color: gold }}>
                    {lead.email}
                  </a>
                  <span>{profile?.name ?? lead.bellyType}</span>
                  <span>{lead.bellyType}</span>
                  <span>
                    Sequence: {lead.sequenceStatus ?? "not enrolled"}
                    {lead.sequenceStep != null ? ` · step ${lead.sequenceStep + 1}/5` : ""}
                  </span>
                  <span>
                    {new Date(lead.createdAt).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm" style={{ color: muted }}>
          {leads.isLoading ? "Loading belly quiz leads…" : "No belly quiz leads yet."}
        </p>
      )}
    </div>
  );
}
