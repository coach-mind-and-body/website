import type { Metadata } from "next";
import BellyResetClient from "./BellyResetClient";

const title = "The 5-Day Belly Reset";
const description =
  "A 5-day reset for women 45-65. Hosted by LeeAnne Chapman and Sara Graham. Free ramp-up, then the $9.99 challenge.";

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
  searchParams: Promise<{
    belly_type?: string;
    ref?: string;
    session_id?: string;
    paid?: string;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <BellyResetClient
      bellyTypeParam={params.belly_type ?? null}
      referralParam={params.ref ?? null}
      sessionIdParam={params.session_id ?? null}
      utmParams={{
        utm_source: params.utm_source,
        utm_medium: params.utm_medium,
        utm_campaign: params.utm_campaign,
        utm_content: params.utm_content,
        utm_term: params.utm_term,
      }}
    />
  );
}
