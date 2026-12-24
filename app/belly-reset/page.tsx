import type { Metadata } from "next";
import BellyResetClient from "./BellyResetClient";

const title = "The 5-Day Belly Reset";
const description =
  "A free 5-day reset for women 45-65 who are doing everything right and still can't zip their jeans. Hosted by LeeAnne Chapman and Sara Graham.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/belly-reset" },
  openGraph: {
    title,
    description,
    url: "/belly-reset",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ belly_type?: string }>;
}) {
  const params = await searchParams;
  return <BellyResetClient bellyTypeParam={params.belly_type ?? null} />;
}
