import type { Metadata } from "next";
import HolisticHealthClient from "./HolisticHealthClient";

export const metadata: Metadata = {
  title: "Holistic Health & Wellness for Women Over 40",
  description:
    "Discover true holistic health and wellness for midlife — how metabolic health, nervous system regulation, hormones, and daily habits work together for lasting change.",
  keywords: [
    "holistic health women over 40",
    "holistic wellness midlife",
    "nervous system regulation",
    "metabolic health women",
  ],
  alternates: { canonical: "/holistic-health-and-wellness" },
  openGraph: {
    title: "Holistic Health & Wellness for Women Over 40",
    description:
      "Metabolic health, nervous system regulation, and daily habits for lasting midlife change.",
    url: "/holistic-health-and-wellness",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Holistic Health & Wellness for Women Over 40",
    description:
      "A whole-person approach to midlife health — body, mind, and habits.",
  },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is holistic health over 40?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "A whole-person approach to midlife health: mind, body, and daily habits together, including hormones, food noise, stress, sleep, and everyday habits. It is not another diet or calorie counting.",
      },
    },
    {
      "@type": "Question",
      name: "What does holistic health coaching for women over 40 look like here?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Private coaching, not a meal plan. 6 Habits in 6 Weeks focuses on mindset, hormones, your relationship with food, and sustainable habits, in six 50-minute sessions with Lee Anne on Google Meet.",
      },
    },
    {
      "@type": "Question",
      name: "Can I work with a holistic health coach in Utah if I do not live in Sandy?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. The practice is based in Sandy and serves the Wasatch Front, and coaching is virtual on Google Meet. More detail is on the Utah health coach page.",
      },
    },
    {
      "@type": "Question",
      name: "Is holistic health coaching a replacement for medical care?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Coaching is not a substitute for professional medical advice. Work with your healthcare provider for labs, diagnosis, and medical treatment decisions.",
      },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <HolisticHealthClient />
    </>
  );
}
