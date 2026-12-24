import type { Metadata } from "next";
import BellyQuizReportClient from "./BellyQuizReportClient";

export const metadata: Metadata = {
  title: { absolute: "Your Belly Type Report | Mind and Body Reset" },
  description: "Printable Belly Type Report with your first steps, Full Plate, breakfasts, recipes, and Daily 3 tracker.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/belly-quiz/report" },
};

export default function Page() {
  return <BellyQuizReportClient />;
}
