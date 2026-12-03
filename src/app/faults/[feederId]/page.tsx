import { Suspense } from "react";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import { FaultDetailScreen } from "./FaultDetailScreen";

export function generateStaticParams(): Array<{ feederId: string }> {
  return SEED_SUBSTATIONS.flatMap((s) => s.feeders.map((f) => ({ feederId: f.id })));
}

async function Detail({ params }: { params: Promise<{ feederId: string }> }) {
  const { feederId } = await params;
  return <FaultDetailScreen feederId={decodeURIComponent(feederId)} />;
}

export default function FaultDetailPage({ params }: { params: Promise<{ feederId: string }> }) {
  return (
    <Suspense fallback={null}>
      <Detail params={params} />
    </Suspense>
  );
}
