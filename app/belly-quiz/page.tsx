import type { Metadata } from "next";
import BellyQuizClient from "./BellyQuizClient";

export const metadata: Metadata = {
  title: { absolute: "What's Really Behind Your Belly? Free Quiz for Women 40+" },
  description:
    "Take the 60-second quiz to find out if it's your hormones, stress, gut or food noise, and get your first 3 steps free.",
  keywords: [
    "belly quiz women 40",
    "hormone belly after 40",
    "cortisol belly quiz",
    "bloating quiz midlife",
    "food noise quiz",
  ],
  alternates: { canonical: "/belly-quiz" },
  openGraph: {
    title: "What's Really Behind Your Belly?",
    description:
      "Your belly isn't stubborn. It's sending you a message. Take the 60-second quiz for women 40+.",
    url: "/belly-quiz",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "What's Really Behind Your Belly?",
    description: "Find out if it's hormones, stress, gut, or food noise — free quiz for women 40+.",
  },
};

export default function Page() {
  return <BellyQuizClient />;
}
