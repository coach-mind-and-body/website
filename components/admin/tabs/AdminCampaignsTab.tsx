"use client";

import "@/components/campaigns/campaign.css";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CAMPAIGN_GIFT_TYPES, DEFAULT_CAMPAIGN_TIMEZONE, dateStrInZone, type CampaignGiftType } from "@shared/campaigns";
import { CampaignCalendar } from "@/components/campaigns/CampaignCalendar";

const INK = "oklch(0.20 0.015 50)";
const MUTED = "oklch(0.52 0.015 50)";
const GOLD = "oklch(0.72 0.12 75)";

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

type Section = "days" | "preview" | "signups" | "settings";

export function AdminCampaignsTab() {
  const list = trpc.seasonalCampaigns.adminList.useQuery();
  const [selected, setSelected] = useState<number | "new" | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <h2 className="font-bold text-2xl" style={{ fontFamily: "'Cormorant Garamond', serif", color: INK }}>
          Campaigns
        </h2>
        <Button onClick={() => setSelected("new")} style={{ background: GOLD }}>+ New campaign</Button>
      </div>
      <p className="text-sm mb-4 max-w-2xl" style={{ color: MUTED }}>
        Daily "open a gift" calendars like the 12 Days of Christmas. Each campaign gets its own page at
        mindandbodyresetcoach.com/your-web-address, and shows in the app while it's running. Gifts unlock at midnight
        in the campaign's time zone.
      </p>

      <div className="grid gap-3 mb-6">
        {list.data?.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelected(c.id)}
            className="text-left rounded-2xl border bg-white p-4 flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: selected === c.id ? GOLD : "oklch(0.90 0.015 80)" }}
          >
            <span>
              <span className="font-bold" style={{ color: INK }}>{c.title}</span>
              <span className="block text-sm" style={{ color: MUTED }}>
                /{c.slug} · starts {c.startDate} · {c.dayCount} days{c.isActive ? "" : " · turned off"}
              </span>
            </span>
            <span className="text-sm font-bold" style={{ color: MUTED }}>
              {c.status === "live" ? "Live now" : c.status === "upcoming" ? "Upcoming" : "Ended"} · {c.signupCount} signups
            </span>
          </button>
        ))}
        {list.data?.length === 0 && <p style={{ color: MUTED }}>No campaigns yet.</p>}
      </div>

      {selected === "new" && <CampaignSettings onSaved={(id) => { void list.refetch(); setSelected(id); }} />}
      {typeof selected === "number" && <CampaignEditor key={selected} id={selected} onChanged={() => void list.refetch()} />}
    </div>
  );
}

function CampaignEditor({ id, onChanged }: { id: number; onChanged: () => void }) {
  const [section, setSection] = useState<Section>("days");
  const detail = trpc.seasonalCampaigns.adminGet.useQuery({ id });
  if (!detail.data) return <p style={{ color: MUTED }}>Loading…</p>;
  const { campaign, days } = detail.data;
  return (
    <div className="rounded-3xl border bg-white p-4 sm:p-6" style={{ borderColor: "oklch(0.90 0.015 80)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-xl font-bold" style={{ color: INK }}>{campaign.title}</h3>
          <a className="text-sm underline" style={{ color: MUTED }} href={`/${campaign.slug}`} target="_blank" rel="noopener">
            Open the live page: /{campaign.slug}
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["days", "preview", "signups", "settings"] as Section[]).map((s) => (
            <Button key={s} variant={section === s ? "default" : "outline"} size="sm" onClick={() => setSection(s)}>
              {s === "days" ? "Days & gifts" : s === "preview" ? "Preview as a date" : s === "signups" ? "Signups" : "Settings"}
            </Button>
          ))}
        </div>
      </div>
      {section === "days" && <DaysEditor campaignId={id} days={days} onSaved={() => { void detail.refetch(); onChanged(); }} />}
      {section === "preview" && <PreviewPanel id={id} startDate={campaign.startDate} timezone={campaign.timezone} />}
      {section === "signups" && <SignupsPanel id={id} slug={campaign.slug} />}
      {section === "settings" && (
        <CampaignSettings
          initial={campaign}
          onSaved={() => { void detail.refetch(); onChanged(); toast.success("Campaign saved"); }}
        />
      )}
    </div>
  );
}

type CampaignForm = {
  id?: number;
  slug: string;
  title: string;
  subtitle: string | null;
  theme: string;
  startDate: string;
  timezone: string;
  isActive: boolean;
  pushEnabled?: boolean;
};

function CampaignSettings({ initial, onSaved }: { initial?: CampaignForm; onSaved: (id: number) => void }) {
  const [form, setForm] = useState<CampaignForm>(
    initial ?? { slug: "", title: "", subtitle: "", theme: "christmas", startDate: "", timezone: DEFAULT_CAMPAIGN_TIMEZONE, isActive: false, pushEnabled: true }
  );
  const save = trpc.seasonalCampaigns.adminSaveCampaign.useMutation();
  const set = <K extends keyof CampaignForm>(k: K, v: CampaignForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <form
      className="grid gap-3 max-w-xl rounded-2xl border bg-white p-4"
      style={{ borderColor: "oklch(0.90 0.015 80)" }}
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          const res = await save.mutateAsync({ ...form, id: initial?.id, subtitle: form.subtitle || null });
          onSaved(res.id);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Couldn't save");
        }
      }}
    >
      {!initial && <h3 className="text-lg font-bold" style={{ color: INK }}>New campaign</h3>}
      <label className="text-sm font-bold">Title<Input value={form.title} onChange={(e) => set("title", e.target.value)} required placeholder="12 Days of Easter" /></label>
      <label className="text-sm font-bold">
        Web address (mindandbodyresetcoach.com/…)
        <Input value={form.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} required placeholder="12-days-of-easter" />
      </label>
      <label className="text-sm font-bold">Subtitle<Textarea value={form.subtitle ?? ""} onChange={(e) => set("subtitle", e.target.value)} rows={2} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-bold">Day 1 date<Input type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} required /></label>
        <label className="text-sm font-bold">
          Look
          <select className="block w-full h-9 rounded-md border px-2 font-normal" value={form.theme} onChange={(e) => set("theme", e.target.value)}>
            <option value="christmas">Christmas (candy canes, snow, sleigh)</option>
            <option value="classic">Classic (cream, presents only)</option>
          </select>
        </label>
      </div>
      <label className="text-sm font-bold">Time zone<Input value={form.timezone} onChange={(e) => set("timezone", e.target.value)} required /></label>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
        Turned on (page is live and the app shows it from a week before Day 1 to a week after the last day)
      </label>
      <label className="flex items-center gap-2 text-sm font-bold">
        <input type="checkbox" checked={form.pushEnabled !== false} onChange={(e) => set("pushEnabled", e.target.checked)} />
        Send an app notification at 7 AM on each gift day (to everyone with the app and notifications on)
      </label>
      <Button type="submit" disabled={save.isPending} style={{ background: GOLD }}>{save.isPending ? "Saving…" : "Save campaign"}</Button>
    </form>
  );
}

type DayRow = {
  id?: number;
  campaignId: number;
  dayNumber: number;
  title: string;
  teaser: string | null;
  description: string | null;
  giftType: CampaignGiftType;
  giftUrl: string | null;
  recipeBody: string | null;
  imageUrl: string | null;
  isBonus: boolean;
  pushMessage?: string | null;
};

function DaysEditor({ campaignId, days, onSaved }: { campaignId: number; days: DayRow[]; onSaved: () => void }) {
  const [editing, setEditing] = useState<DayRow | null>(null);
  const del = trpc.seasonalCampaigns.adminDeleteDay.useMutation();
  const testPush = trpc.seasonalCampaigns.adminSendTestPush.useMutation();
  const nextNumber = Math.max(0, ...days.filter((d) => !d.isBonus).map((d) => d.dayNumber)) + 1;
  return (
    <div className="grid gap-2">
      {days.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3" style={{ borderColor: "oklch(0.90 0.015 80)" }}>
          <span>
            <b style={{ color: INK }}>{d.isBonus ? `Bonus (opens Day ${d.dayNumber})` : `Day ${d.dayNumber}`}:</b> {d.title}
            <span className="block text-xs" style={{ color: MUTED }}>
              {d.giftType}
              {d.giftUrl ? (d.giftUrl.startsWith("http") ? " · link" : " · protected file") : " · no file or link"}
              {d.recipeBody ? " · has recipe text" : ""}
              {d.teaser ? ` · locked door says "${d.teaser}"` : ""}
              {!d.isBonus && d.pushMessage ? " · custom app notification" : ""}
            </span>
          </span>
          <span className="flex gap-2">
            {!d.isBonus && (
              <Button
                size="sm"
                variant="outline"
                disabled={testPush.isPending}
                title="Sends this day's 7 AM notification to your own iPhone only"
                onClick={async () => {
                  try {
                    const res = await testPush.mutateAsync({ campaignId, dayNumber: d.dayNumber });
                    if (res.sent > 0) toast.success(`Sent to your iPhone: "${res.title}"`);
                    else if (res.devices === 0) toast.error("No iPhone with notifications on is signed in to your account.");
                    else toast.error("Apple didn't accept the test. Check the push settings on the server.");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Couldn't send");
                  }
                }}
              >
                Test notification
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setEditing(d)}>Edit</Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (!d.id || !window.confirm(`Delete ${d.isBonus ? "the bonus" : `Day ${d.dayNumber}`}? This can't be undone.`)) return;
                await del.mutateAsync({ id: d.id });
                onSaved();
              }}
            >
              Delete
            </Button>
          </span>
        </div>
      ))}
      <div className="flex gap-2 mt-2">
        <Button variant="outline" onClick={() => setEditing({ campaignId, dayNumber: nextNumber, title: "", teaser: "", description: "", giftType: "pdf", giftUrl: "", recipeBody: "", imageUrl: "", isBonus: false })}>
          + Add a day
        </Button>
        <Button variant="outline" onClick={() => setEditing({ campaignId, dayNumber: Math.max(1, nextNumber - 1), title: "", teaser: "", description: "", giftType: "pdf", giftUrl: "", recipeBody: "", imageUrl: "", isBonus: true })}>
          + Add a surprise bonus
        </Button>
      </div>
      {editing && <DayForm key={editing.id ?? "new"} initial={editing} onDone={() => { setEditing(null); onSaved(); }} onCancel={() => setEditing(null)} />}
    </div>
  );
}

function DayForm({ initial, onDone, onCancel }: { initial: DayRow; onDone: () => void; onCancel: () => void }) {
  const [d, setD] = useState<DayRow>(initial);
  const save = trpc.seasonalCampaigns.adminSaveDay.useMutation();
  const uploadGift = trpc.seasonalCampaigns.adminUploadGift.useMutation();
  const uploadImage = trpc.seasonalCampaigns.adminUploadImage.useMutation();
  const set = <K extends keyof DayRow>(k: K, v: DayRow[K]) => setD((x) => ({ ...x, [k]: v }));

  async function upload(file: File, kind: "gift" | "image") {
    try {
      const base64Data = await readAsBase64(file);
      const input = { campaignId: d.campaignId, fileName: file.name, mimeType: file.type || "application/octet-stream", base64Data };
      if (kind === "gift") set("giftUrl", (await uploadGift.mutateAsync(input)).giftUrl);
      else set("imageUrl", (await uploadImage.mutateAsync(input)).url);
      toast.success("Uploaded. Remember to save.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  }

  return (
    <form
      className="grid gap-3 rounded-2xl border p-4 mt-3"
      style={{ borderColor: GOLD, background: "oklch(0.985 0.008 80)" }}
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await save.mutateAsync({ ...d, teaser: d.teaser || null, description: d.description || null, giftUrl: d.giftUrl || null, recipeBody: d.recipeBody || null, imageUrl: d.imageUrl || null, pushMessage: d.pushMessage || null });
          toast.success("Saved");
          onDone();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Couldn't save");
        }
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-bold">{d.isBonus ? "Opens on day" : "Day number"}<Input type="number" min={1} max={60} value={d.dayNumber} onChange={(e) => set("dayNumber", Number(e.target.value))} /></label>
        <label className="text-sm font-bold">
          Gift type
          <select className="block w-full h-9 rounded-md border px-2 font-normal" value={d.giftType} onChange={(e) => set("giftType", e.target.value as CampaignGiftType)}>
            {CAMPAIGN_GIFT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
      </div>
      {d.isBonus && (
        <p className="text-xs" style={{ color: MUTED }}>
          A surprise bonus stays completely hidden (no locked door, no teaser) until its day unlocks.
        </p>
      )}
      <label className="text-sm font-bold">Gift title<Input value={d.title} onChange={(e) => set("title", e.target.value)} required /></label>
      <label className="text-sm font-bold">
        Locked-door teaser <span className="font-normal" style={{ color: MUTED }}>(what people see before it opens; never the gift itself)</span>
        <Input value={d.teaser ?? ""} onChange={(e) => set("teaser", e.target.value)} placeholder={`Day ${d.dayNumber}`} />
      </label>
      <label className="text-sm font-bold">Description<Textarea value={d.description ?? ""} onChange={(e) => set("description", e.target.value)} rows={2} /></label>
      <label className="text-sm font-bold">
        Gift file or link
        <Input value={d.giftUrl ?? ""} onChange={(e) => set("giftUrl", e.target.value)} placeholder="https://… or upload a file below" />
      </label>
      <label className="text-sm" style={{ color: MUTED }}>
        Upload a PDF or video (kept private until the day opens):{" "}
        <input type="file" accept="application/pdf,video/*,image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], "gift")} />
        {uploadGift.isPending && " Uploading…"}
      </label>
      {!d.isBonus && (
        <label className="text-sm font-bold">
          App notification wording <span className="font-normal" style={{ color: MUTED }}>(optional, sent at 7 AM that day)</span>
          <Input
            value={d.pushMessage ?? ""}
            maxLength={240}
            onChange={(e) => set("pushMessage", e.target.value)}
            placeholder={`Leave blank for: "${d.title || "Gift title"}. Tap to open today's gift…"`}
          />
        </label>
      )}
      <label className="text-sm font-bold">Picture (optional)<Input value={d.imageUrl ?? ""} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://…" /></label>
      <label className="text-sm" style={{ color: MUTED }}>
        Upload a picture: <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], "image")} />
        {uploadImage.isPending && " Uploading…"}
      </label>
      <label className="text-sm font-bold">
        Recipe or text <span className="font-normal" style={{ color: MUTED }}>(shows on the page and in the app; ## for a recipe title, - for ingredients, 1. for steps)</span>
        <Textarea value={d.recipeBody ?? ""} onChange={(e) => set("recipeBody", e.target.value)} rows={8} className="font-mono text-xs" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending} style={{ background: GOLD }}>{save.isPending ? "Saving…" : "Save day"}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function PreviewPanel({ id, startDate, timezone }: { id: number; startDate: string; timezone: string }) {
  const [date, setDate] = useState(() => dateStrInZone(new Date(), timezone) < startDate ? startDate : dateStrInZone(new Date(), timezone));
  const [time, setTime] = useState("12:00");
  const preview = trpc.seasonalCampaigns.adminPreview.useQuery({ id, date, time });
  const previewNow = useMemo(() => (preview.data ? new Date(preview.data.asOf) : undefined), [preview.data]);
  return (
    <div>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="text-sm font-bold">Date<Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        <label className="text-sm font-bold">Time ({timezone})<Input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} /></label>
        <p className="text-sm" style={{ color: MUTED }}>Shows exactly what a signed-up visitor sees at that moment. Nothing is saved.</p>
      </div>
      {preview.data && previewNow && (
        <div className="cmp" style={{ minHeight: 0, borderRadius: 24 }}>
          <div className="cmp-wrap">
            <div className="cmp-body">
              <span className="cmp-preview-tag">Preview · {date} {time}</span>
              <CampaignCalendar data={preview.data} previewNow={previewNow} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SignupsPanel({ id, slug }: { id: number; slug: string }) {
  const signups = trpc.seasonalCampaigns.adminSignups.useQuery({ id });
  const rows = signups.data ?? [];
  function exportCsv() {
    const header = ["email", "first_name", "source", "signed_up_at"];
    const lines = rows.map((r) => [r.email, r.firstName ?? "", r.source, new Date(r.createdAt).toISOString()].map(csvCell).join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-signups-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-sm" style={{ color: MUTED }}>
          {rows.length} signups ({rows.filter((r) => r.source === "web").length} from the website, {rows.filter((r) => r.source === "app").length} from the app)
        </p>
        <Button onClick={exportCsv} disabled={!rows.length} style={{ background: GOLD }}>Download CSV</Button>
      </div>
      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "oklch(0.90 0.015 80)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left" style={{ color: MUTED }}>
              <th className="p-2">Email</th><th className="p-2">First name</th><th className="p-2">From</th><th className="p-2">Signed up</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t" style={{ borderColor: "oklch(0.90 0.015 80)" }}>
                <td className="p-2">{r.email}</td>
                <td className="p-2">{r.firstName ?? ""}</td>
                <td className="p-2">{r.source === "app" ? "App" : "Website"}</td>
                <td className="p-2 whitespace-nowrap">{new Date(r.createdAt).toLocaleString("en-US", { timeZone: "America/Denver", dateStyle: "medium", timeStyle: "short" })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
