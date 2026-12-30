"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Heart, Smartphone, Video } from "lucide-react";
import { toast } from "sonner";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { BRAND } from "@shared/brand";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/hooks/use-auth";

const INCLUDES = [
  "Full Mind & Body Reset iOS and web app access",
  "Daily 3 tracker to keep the six habits close",
  "AI food photo log when you want a quicker meal note",
  "Paywalled follow-along workout video library",
  "Monthly live alumni Q&A with Lee Anne Chapman and Sara Graham",
];

export default function MembershipClient() {
  const searchParams = useSearchParams();
  const success = searchParams?.get("success") === "1";
  const { isAuthenticated } = useAuth();
  const billing = trpc.membership.billingStatus.useQuery();
  const me = trpc.membership.me.useQuery();
  const checkout = trpc.membership.createCheckout.useMutation({
    onSuccess: (data) => {
      if (data.url) {
        toast.info("Opening secure checkout…");
        window.location.href = data.url;
      }
    },
    onError: (err) => toast.error(err.message || "Could not start checkout. Please try again."),
  });

  useEffect(() => {
    if (success) toast.success("You're in. Welcome to Alumni Continuity.");
  }, [success]);

  const configured = billing.data?.configured ?? false;
  const alreadyActive = me.data?.status === "active";

  return (
    <div className="min-h-screen" style={{ background: "#faf5f5", color: "#3e3e3e" }}>
      <SiteNav />
      <main className="container max-w-3xl mx-auto px-4 py-12 md:py-16">
        <p
          className="text-xs font-bold uppercase tracking-widest mb-3"
          style={{ color: "#305927" }}
        >
          For 6 Habits in 6 Weeks graduates
        </p>
        <h1
          className="text-4xl md:text-5xl font-bold leading-tight mb-4"
          style={{ fontFamily: "'Cormorant Garamond', serif", color: "#305927" }}
        >
          Mind &amp; Body Reset App + Alumni Continuity
        </h1>
        <p className="text-lg leading-relaxed mb-6" style={{ color: "#5a5050" }}>
          Keep the tools, the follow-along workouts, and a monthly live conversation with
          Lee Anne Chapman and Sara Graham — without starting over.
        </p>

        <div
          className="rounded-3xl border bg-white p-6 md:p-8 shadow-sm mb-8"
          style={{ borderColor: "#e8ddd8" }}
        >
          <div className="flex items-end gap-2 mb-2">
            <span
              className="text-5xl font-bold"
              style={{ fontFamily: "'Cormorant Garamond', serif", color: "#305927" }}
            >
              $29
            </span>
            <span className="text-sm mb-2" style={{ color: "#7a6e6e" }}>
              / month
            </span>
          </div>
          <p className="text-sm mb-6" style={{ color: "#7a6e6e" }}>
            Billed on the web — no Apple in-app purchase cut. Cancel anytime.
          </p>

          <ul className="space-y-3 mb-8">
            {INCLUDES.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm leading-relaxed">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" style={{ color: "#ca9c4e" }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {success || alreadyActive ? (
            <div
              className="rounded-2xl px-4 py-4 text-sm"
              style={{ background: "#f4f8f4", color: "#305927" }}
            >
              Your Alumni Continuity membership is active. Open the{" "}
              <Link href="/habit-tracker" className="underline font-semibold">
                web app
              </Link>{" "}
              or the iPhone app with the same email.
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => checkout.mutate()}
                disabled={!configured || checkout.isPending || billing.isLoading}
                className="w-full rounded-full py-3.5 text-sm font-bold disabled:opacity-60"
                style={{ background: "#ca9c4e", color: "white" }}
              >
                {checkout.isPending
                  ? "Opening checkout…"
                  : configured
                    ? "Join for $29/month"
                    : "Checkout opening soon"}
              </button>
              {!configured && !billing.isLoading ? (
                <p className="text-xs mt-3 text-center" style={{ color: "#c47a6a" }}>
                  {billing.data?.message ||
                    "Checkout stays closed until the $29/month Stripe price is configured."}
                </p>
              ) : (
                <p className="text-xs mt-3 text-center" style={{ color: "#7a6e6e" }}>
                  Secure Stripe checkout. {isAuthenticated ? "We'll use your signed-in email." : "You'll enter your email on the next screen."}
                </p>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          {[
            { icon: Smartphone, title: "The app stays with you", body: "Daily 3, food photos, and habits in one warm place." },
            { icon: Video, title: "Follow-along workouts", body: "Member videos stay unlocked while Continuity is active." },
            { icon: Heart, title: "Stay close to your coaches", body: "Monthly live Q&A with Lee Anne and Sara." },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border bg-white p-5"
              style={{ borderColor: "#e8ddd8" }}
            >
              <card.icon size={20} style={{ color: "#c47a6a" }} />
              <h2
                className="font-bold mt-3 mb-1"
                style={{ fontFamily: "'Cormorant Garamond', serif", color: "#305927" }}
              >
                {card.title}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "#5a5050" }}>
                {card.body}
              </p>
            </div>
          ))}
        </div>

        <p className="text-sm text-center" style={{ color: "#7a6e6e" }}>
          Questions? Call {BRAND.phoneDisplay} or{" "}
          <Link href="/login?returnTo=/membership" className="underline" style={{ color: "#305927" }}>
            sign in
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
