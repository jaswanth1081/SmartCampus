import { Suspense } from "react";
import { notFound } from "next/navigation";

import ProtectedDashboardGate from "@/components/protected-dashboard-gate";
import { isPortalSection } from "@/lib/portal-sections";

export default function CoeDashboardSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-slate-100 dark:bg-slate-950" />}>
      <ResolvedCoeSection params={params} />
    </Suspense>
  );
}

async function ResolvedCoeSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isPortalSection("coe", section) || section === "overview") notFound();
  return <ProtectedDashboardGate portal="coe" section={section} />;
}
