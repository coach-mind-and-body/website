"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

const MUTED = "oklch(0.52 0.015 50)";
const GOLD = "oklch(0.72 0.12 75)";

export function AdminChallengeHubPanel() {
  const overview = trpc.challengeHub.adminOverview.useQuery();
  const groups = trpc.challengeHub.state.useQuery();
  const saveSettings = trpc.challengeHub.adminSaveSettings.useMutation({
    onSuccess: () => {
      toast.success("Hub settings saved");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const saveDay = trpc.challengeHub.adminSaveDay.useMutation({
    onSuccess: () => {
      toast.success("Day saved");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const saveGroup = trpc.challengeHub.adminSaveGroup.useMutation({
    onSuccess: () => {
      toast.success("Group saved");
      void groups.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const moderate = trpc.challengeHub.adminModerate.useMutation({
    onSuccess: () => void overview.refetch(),
    onError: (e) => toast.error(e.message),
  });
  const announce = trpc.challengeHub.adminAnnounce.useMutation({
    onSuccess: () => {
      toast.success("Winner announced in the app");
      void overview.refetch();
    },
  });
  const draw = trpc.challengeHub.adminDraw.useMutation({
    onSuccess: (winner) => {
      toast.success(`Winner: ${winner.name}`);
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const savePush = trpc.challengeHub.adminSavePush.useMutation({
    onSuccess: () => {
      toast.success("Push saved. Nothing sends until you send it or the schedule is on.");
      void overview.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const sendNow = trpc.challengeHub.adminSendPushNow.useMutation({
    onSuccess: (r) => toast.success(`Sent to ${r.sent}`),
    onError: (e) => toast.error(e.message),
  });

  const [facebook, setFacebook] = useState("");
  const [drawDay, setDrawDay] = useState("");
  const [partDay, setPartDay] = useState("");
  const participation = trpc.challengeHub.adminParticipation.useQuery(
    { dayDate: partDay },
    { enabled: /^\d{4}-\d{2}-\d{2}$/.test(partDay) }
  );
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [audience, setAudience] = useState<"challenge" | "ramp" | "group">("challenge");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupKind, setGroupKind] = useState<"fast" | "custom">("fast");
  const [groupGoal, setGroupGoal] = useState("");
  const preview = trpc.challengeHub.adminPreviewPush.useQuery({ audience });
  const data = overview.data;
  const settings = data?.settings;

  return (
    <div className="space-y-6 mt-8">
      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Challenge hub and Facebook</h3>
        <p className="text-sm mb-3" style={{ color: MUTED }}>
          The in-app group sits alongside the Facebook group. Leave the URL empty to hide the link.
        </p>
        <input
          value={facebook || settings?.facebookGroupUrl || ""}
          onChange={(e) => setFacebook(e.target.value)}
          placeholder="Facebook group URL"
          className="w-full h-10 px-3 rounded-lg border mb-2"
        />
        <button type="button" className="text-sm font-bold" onClick={() => saveSettings.mutate({ facebookGroupUrl: facebook || settings?.facebookGroupUrl || null })}>
          Save Facebook link
        </button>
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Day content, videos, and lives</h3>
        {data?.days.map((day) => (
          <DayEditor key={day.dayNumber} day={day} onSave={(next) => saveDay.mutate(next)} />
        ))}
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Group challenges and fasts</h3>
        <div className="flex flex-wrap gap-2 mb-3">
          <input value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} placeholder="Title" className="h-10 px-3 rounded-lg border" />
          <select value={groupKind} onChange={(e) => setGroupKind(e.target.value as "fast" | "custom")} className="h-10 px-3 rounded-lg border">
            <option value="fast">Group fast</option>
            <option value="custom">Group challenge</option>
          </select>
          <input value={groupGoal} onChange={(e) => setGroupGoal(e.target.value)} placeholder="Daily goal" className="h-10 px-3 rounded-lg border" />
          <button
            type="button"
            className="h-10 px-4 rounded-full text-sm font-bold text-white"
            style={{ background: GOLD }}
            onClick={() => groupTitle && saveGroup.mutate({ title: groupTitle, kind: groupKind, dailyGoal: groupGoal, description: groupGoal })}
          >
            Create group
          </button>
        </div>
        {groups.data?.groups.map((group) => (
          <p key={group.id} className="text-sm">{group.title} · {group.kind} · {group.dailyGoal}</p>
        ))}
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Moderate the app feed</h3>
        {data?.feed.posts.map((post) => (
          <div key={post.id} className="border rounded-xl p-3 mb-2">
            <p className="text-sm font-semibold">{post.displayName} · group {post.groupId}{post.hidden ? " · hidden" : ""}{post.pinned ? " · pinned" : ""}</p>
            <p className="text-sm">{post.body}</p>
            <div className="flex gap-2 mt-2 text-xs font-bold">
              <button type="button" onClick={() => moderate.mutate({ postId: post.id, action: post.pinned ? "unpin" : "pin" })}>{post.pinned ? "Unpin" : "Pin"}</button>
              <button type="button" onClick={() => moderate.mutate({ postId: post.id, action: post.hidden ? "unhide" : "hide" })}>{post.hidden ? "Unhide" : "Hide"}</button>
              <button type="button" onClick={() => moderate.mutate({ postId: post.id, action: "delete" })}>Delete</button>
            </div>
          </div>
        ))}
        {data?.feed.reports.map((report) => (
          <p key={report.id} className="text-xs" style={{ color: MUTED }}>Report on post {report.postId}: {report.reason}</p>
        ))}
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Draw, announce, and who posted</h3>
        <div className="flex gap-2 mb-3">
          <input type="date" value={drawDay} onChange={(e) => setDrawDay(e.target.value)} className="h-10 px-3 rounded-lg border" />
          <button type="button" className="text-sm font-bold" onClick={() => drawDay && draw.mutate({ dayDate: drawDay })}>Draw winner</button>
        </div>
        {data?.draws.map((row) => (
          <div key={row.id} className="text-sm mb-1">
            {String(row.dayDate)} · {row.winnerName}
            {!row.announcedAt && (
              <button type="button" className="ml-2 font-bold" onClick={() => announce.mutate({ drawId: row.id })}>Announce in the app</button>
            )}
            {row.announcedAt ? " · announced" : ""}
          </div>
        ))}
        <input type="date" value={partDay} onChange={(e) => setPartDay(e.target.value)} className="h-10 px-3 rounded-lg border mt-2" />
        {participation.data?.map((row) => (
          <p key={`${row.email}-${row.posted}`} className="text-xs">{row.name} · {row.email}</p>
        ))}
      </section>

      <section className="rounded-2xl p-5 bg-white" style={{ border: "1px solid oklch(0.93 0.02 50)" }}>
        <h3 className="font-bold mb-2">Push notifications</h3>
        <p className="text-sm mb-3" style={{ color: MUTED }}>All channels start off. Deploy never sends. Members who turned challenge pushes off are skipped.</p>
        <label className="flex items-center gap-2 text-sm mb-2">
          <input type="checkbox" checked={!!settings?.dailyReminderEnabled} onChange={(e) => saveSettings.mutate({ dailyReminderEnabled: e.target.checked })} />
          Daily challenge reminder
        </label>
        <input
          type="time"
          value={settings?.dailyReminderTime || "08:00"}
          onChange={(e) => saveSettings.mutate({ dailyReminderTime: e.target.value })}
          className="h-10 px-3 rounded-lg border mb-2"
        />
        <label className="flex items-center gap-2 text-sm mb-2">
          <input type="checkbox" checked={!!settings?.liveEventEnabled} onChange={(e) => saveSettings.mutate({ liveEventEnabled: e.target.checked })} />
          Live event starting
        </label>
        <label className="flex items-center gap-2 text-sm mb-2">
          <input type="checkbox" checked={!!settings?.coachPostEnabled} onChange={(e) => saveSettings.mutate({ coachPostEnabled: e.target.checked })} />
          New coach post or pinned post
        </label>
        <label className="flex items-center gap-2 text-sm mb-3">
          <input type="checkbox" checked={!!settings?.scheduledPushEnabled} onChange={(e) => saveSettings.mutate({ scheduledPushEnabled: e.target.checked })} />
          Allow scheduled pushes
        </label>
        <input value={pushTitle} onChange={(e) => setPushTitle(e.target.value)} placeholder="Title" className="w-full h-10 px-3 rounded-lg border mb-2" />
        <input value={pushBody} onChange={(e) => setPushBody(e.target.value)} placeholder="Message" className="w-full h-10 px-3 rounded-lg border mb-2" />
        <select value={audience} onChange={(e) => setAudience(e.target.value as "challenge" | "ramp" | "group")} className="h-10 px-3 rounded-lg border mb-2">
          <option value="challenge">Paid challenge members</option>
          <option value="ramp">Ramp-up members</option>
        </select>
        <p className="text-xs mb-2" style={{ color: MUTED }}>
          Preview: {preview.data?.optedIn ?? 0} opted-in of {preview.data?.recipients ?? 0} signed-in members
        </p>
        <div className="flex gap-2">
          <button type="button" className="text-sm font-bold" onClick={() => savePush.mutate({ title: pushTitle, body: pushBody, audience, status: "draft" })}>Save draft</button>
          <button type="button" className="text-sm font-bold" onClick={() => savePush.mutate({ title: pushTitle, body: pushBody, audience, status: "scheduled", sendAt: new Date(Date.now() + 3600000).toISOString() })}>Schedule in 1 hour</button>
        </div>
        {data?.jobs.map((job) => (
          <div key={job.id} className="text-sm mt-2">
            {job.title} · {job.status}
            {job.status !== "sent" && (
              <button type="button" className="ml-2 font-bold" onClick={() => sendNow.mutate({ jobId: job.id })}>Send now</button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}

function DayEditor({
  day,
  onSave,
}: {
  day: {
    dayNumber: number;
    myth: string;
    truth: string;
    practice: string;
    fuel: string;
    move: string;
    reset: string;
    videoUrl: string;
    action: string;
    liveTime: string;
    liveUrl: string;
  };
  onSave: (day: {
    dayNumber: number;
    myth: string;
    truth: string;
    practice: string;
    fuel: string;
    move: string;
    reset: string;
    videoUrl: string;
    action: string;
    liveTime: string;
    liveUrl: string;
  }) => void;
}) {
  const [draft, setDraft] = useState(day);
  return (
    <div className="border rounded-xl p-3 mb-3 space-y-2">
      <p className="text-xs font-bold">Day {day.dayNumber}</p>
      {(["myth", "truth", "practice", "fuel", "move", "reset", "videoUrl", "action", "liveTime", "liveUrl"] as const).map((key) => (
        <input
          key={key}
          value={draft[key]}
          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          placeholder={key}
          className="w-full h-9 px-3 rounded-lg border text-sm"
        />
      ))}
      <button type="button" className="text-sm font-bold" onClick={() => onSave(draft)}>Save day {day.dayNumber}</button>
    </div>
  );
}
