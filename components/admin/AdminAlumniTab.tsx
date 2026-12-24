"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

const ink = "oklch(0.20 0.015 50)";
const muted = "oklch(0.52 0.015 50)";
const gold = "oklch(0.72 0.12 75)";
const line = "oklch(0.90 0.015 80)";

export default function AdminAlumniTab() {
  const utils = trpc.useUtils();
  const members = trpc.membership.adminList.useQuery();
  const billing = trpc.membership.billingStatus.useQuery();
  const day42 = trpc.membership.adminDay42Status.useQuery();
  const preview = trpc.membership.adminPreviewDay42.useQuery({ firstName: "Ava" });
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [testTo, setTestTo] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const grant = trpc.membership.adminGrant.useMutation({
    onSuccess: () => {
      toast.success("Alumni Continuity granted");
      setEmail("");
      setName("");
      void utils.membership.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  const setStatus = trpc.membership.adminSetStatus.useMutation({
    onSuccess: () => {
      toast.success("Membership updated");
      void utils.membership.adminList.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  const setDay42 = trpc.membership.adminSetDay42Enabled.useMutation({
    onSuccess: (data) => {
      toast.success(data.enabled ? "Day-42 emails are on" : "Day-42 emails are off");
      void utils.membership.adminDay42Status.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });
  const sendTest = trpc.membership.adminSendDay42Test.useMutation({
    onSuccess: () => toast.success("Test email sent"),
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="mt-12 space-y-10">
      <section>
        <h2 className="font-bold text-2xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: ink }}>
          Alumni Continuity
        </h2>
        <p className="text-sm mb-4" style={{ color: muted }}>
          $29/month web membership. Active members can open the app workout library.
          Checkout stays closed until Stripe and STRIPE_CONTINUITY_PRICE_ID are set.
        </p>
        <p className="text-xs mb-6" style={{ color: billing.data?.configured ? "#305927" : "#c47a6a" }}>
          {billing.data?.configured ? "Stripe checkout is configured." : billing.data?.message}
        </p>

        <form
          className="flex flex-col md:flex-row gap-2 mb-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!email.trim()) return;
            grant.mutate({ email: email.trim(), name: name.trim() || undefined });
          }}
        >
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name (optional)"
            className="rounded-full border px-4 py-2 text-sm"
            style={{ borderColor: line }}
          />
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email to grant or comp"
            type="email"
            required
            className="flex-1 rounded-full border px-4 py-2 text-sm"
            style={{ borderColor: line }}
          />
          <button
            type="submit"
            disabled={grant.isPending}
            className="rounded-full px-4 py-2 text-xs font-bold text-white"
            style={{ background: gold }}
          >
            Grant access
          </button>
        </form>

        <div className="overflow-x-auto rounded-2xl border bg-white" style={{ borderColor: line }}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left" style={{ color: muted }}>
                <th className="px-4 py-3 font-semibold">Member</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Manage</th>
              </tr>
            </thead>
            <tbody>
              {(members.data ?? []).map((row) => (
                <tr key={row.id} className="border-t" style={{ borderColor: line }}>
                  <td className="px-4 py-3">
                    <div className="font-semibold" style={{ color: ink }}>{row.name || "—"}</div>
                    <div className="text-xs" style={{ color: muted }}>{row.email}</div>
                  </td>
                  <td className="px-4 py-3 capitalize">{row.status}</td>
                  <td className="px-4 py-3">{row.source}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {(["active", "paused", "cancelled"] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          disabled={row.status === status || setStatus.isPending}
                          onClick={() => setStatus.mutate({ membershipId: row.id, status })}
                          className="rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-40"
                          style={{ borderColor: line, color: ink }}
                        >
                          {status === "cancelled" ? "Revoke" : status === "paused" ? "Pause" : "Activate"}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {(members.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-sm" style={{ color: muted }}>
                    No Alumni Continuity members yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="font-bold text-2xl mb-2" style={{ fontFamily: "'Cormorant Garamond', serif", color: ink }}>
          Day-42 review &amp; referral
        </h2>
        <p className="text-sm mb-4" style={{ color: muted }}>
          Default off. Turning this on only emails graduates whose Day-42 date is on or after
          the first enable time, so historical clients are not blasted.
        </p>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <button
            type="button"
            onClick={() => setDay42.mutate({ enabled: !(day42.data?.enabled ?? false) })}
            className="rounded-full px-4 py-2 text-xs font-bold text-white"
            style={{ background: day42.data?.enabled ? "#305927" : gold }}
          >
            {day42.data?.enabled ? "Automation on — click to turn off" : "Automation off — click to turn on"}
          </button>
          <span className="text-xs" style={{ color: muted }}>
            {day42.data?.sentCount ?? 0} live emails recorded
            {day42.data?.enabledAt ? ` · first enabled ${new Date(day42.data.enabledAt).toLocaleString()}` : ""}
          </span>
        </div>
        <div className="flex flex-col md:flex-row gap-2 mb-4">
          <input
            value={testTo}
            onChange={(event) => setTestTo(event.target.value)}
            placeholder="Send test to this email"
            type="email"
            className="flex-1 rounded-full border px-4 py-2 text-sm"
            style={{ borderColor: line }}
          />
          <button
            type="button"
            disabled={!testTo || sendTest.isPending}
            onClick={() => sendTest.mutate({ to: testTo, firstName: "Ava" })}
            className="rounded-full border px-4 py-2 text-xs font-bold"
            style={{ borderColor: line, color: ink }}
          >
            Send test
          </button>
          <button
            type="button"
            onClick={() => setShowPreview((value) => !value)}
            className="rounded-full border px-4 py-2 text-xs font-bold"
            style={{ borderColor: line, color: ink }}
          >
            {showPreview ? "Hide preview" : "Preview email"}
          </button>
        </div>
        {showPreview && preview.data ? (
          <div className="rounded-2xl border bg-white p-4" style={{ borderColor: line }}>
            <p className="text-sm font-semibold mb-3" style={{ color: ink }}>{preview.data.subject}</p>
            <iframe
              title="Day-42 email preview"
              className="w-full min-h-[420px] rounded-xl border"
              style={{ borderColor: line }}
              srcDoc={preview.data.html}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
