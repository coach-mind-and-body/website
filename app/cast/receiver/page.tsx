import { noindexWithoutInheritedCanonical } from "@/lib/noindexMetadata";
import CastReceiverClient from "./CastReceiverClient";

export const metadata = noindexWithoutInheritedCanonical({
  title: { absolute: "Workout Cast Receiver" },
  description: "Chromecast receiver for Mind & Body Reset workouts.",
});

export default async function CastReceiverPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const params = await searchParams;
  return <CastReceiverClient demo={params.demo === "1"} />;
}
