"use client";

import { useMemo, useState } from "react";
import {
  BELLY_RESET_DAYS,
  SCORECARD_PROMPTS,
  emptyScorecard,
  isFiveForFive,
  parseCheckins,
  scorecardTotal,
  type BellyResetCheckins,
  type Daily3Key,
  type Scorecard,
  type ScorecardKey,
} from "@shared/bellyReset";

const GREEN = "#305927";
const GOLD = "#ca9c4e";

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

export default function BellyResetMemberHub({
  firstName,
  checkins,
  onChange,
}: {
  firstName: string;
  checkins: BellyResetCheckins;
  onChange: (next: BellyResetCheckins) => void;
}) {
  const five = useMemo(() => isFiveForFive(checkins), [checkins]);
  const before = checkins.scoreDay1 ?? checkins.scoreDay0;
  const after = checkins.scoreDay5;

  const toggle = (dayIndex: number, key: Daily3Key) => {
    const next = parseCheckins(checkins);
    next.days[dayIndex] = { ...next.days[dayIndex], [key]: !next.days[dayIndex][key] };
    onChange(next);
  };

  return (
    <section id="tracker" className="rounded-3xl p-6 sm:p-8 mb-10 bg-white" style={{ border: "1px solid #eadfce" }}>
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
          You're in, {firstName || "friend"}.
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "#4a5546" }}>
          Check your email for the welcome note, your how-you-feel check-in, and your personal referral link.
        </p>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-2xl font-bold" style={{ fontFamily: "'Cormorant Garamond', serif", color: GREEN }}>
            Your 5-Day Daily 3 Tracker
          </h3>
          <p className="text-sm mt-1" style={{ color: "#4a5546" }}>
            Fuel, Move, Reset. Notice energy, sleep, cravings, bloating, and mood. How you feel is the measure.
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
                  <div className="text-xs" style={{ color: "#6b7566" }}>{day.practice}</div>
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
        <ScoreEditor
          title="Day 1 check-in"
          value={before ?? emptyScorecard()}
          onSave={(score) => onChange({ ...parseCheckins(checkins), scoreDay0: score, scoreDay1: score })}
        />
        <ScoreEditor
          title="Day 5 check-in"
          value={after ?? emptyScorecard()}
          onSave={(score) => onChange({ ...parseCheckins(checkins), scoreDay5: score })}
        />
      </div>
      {before && after && (
        <div className="mt-6 text-sm" style={{ color: GREEN }}>
          Before and after: {SCORECARD_PROMPTS.map((p) => `${p.label} ${before[p.key as ScorecardKey]} → ${after[p.key as ScorecardKey]}`).join(" · ")}
        </div>
      )}
      {five && <p className="mt-6 text-sm font-semibold" style={{ color: GOLD }}>You finished the Daily 3 every day. Beautifully done.</p>}
    </section>
  );
}
