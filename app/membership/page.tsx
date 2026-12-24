import type { Metadata } from "next";
import { Suspense } from "react";
import MembershipClient from "./MembershipClient";

export const metadata: Metadata = {
  title: { absolute: "Alumni Continuity Membership | $29/month | Mind & Body Reset" },
  description:
    "Keep the Mind & Body Reset app, Daily 3 tracker, AI food photo log, follow-along workouts, and monthly alumni Q&A with Lee Anne Chapman and Sara Graham. $29/month, billed on the web.",
  alternates: { canonical: "/membership" },
  openGraph: {
    title: "Alumni Continuity Membership · $29/month",
    description:
      "For 6-Week RECLAIM graduates: app access, follow-along workouts, and monthly live Q&A with Lee Anne Chapman and Sara Graham.",
    url: "/membership",
    type: "website",
  },
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ background: "#faf5f5" }} />}>
      <MembershipClient />
    </Suspense>
  );
}
