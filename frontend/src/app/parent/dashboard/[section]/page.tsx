import { Suspense } from "react";
import { notFound } from "next/navigation";

import ProtectedDashboardGate from "@/components/protected-dashboard-gate";
import { isPortalSection } from "@/lib/portal-sections";

export default function ParentDashboardSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-slate-100 dark:bg-slate-950" />}>
      <ResolvedParentSection params={params} />
    </Suspense>
  );
}

async function ResolvedParentSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isPortalSection("parent", section) || section === "overview") notFound();
  return <ProtectedDashboardGate portal="parent" section={section} />;
}
