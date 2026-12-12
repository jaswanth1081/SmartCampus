import { Suspense } from "react";
import { notFound } from "next/navigation";

import ProtectedDashboardGate from "@/components/protected-dashboard-gate";
import { isPortalSection } from "@/lib/portal-sections";

export default function FacultyDashboardSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-slate-100 dark:bg-slate-950" />}>
      <ResolvedFacultySection params={params} />
    </Suspense>
  );
}

async function ResolvedFacultySection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isPortalSection("faculty", section) || section === "overview") notFound();
  return <ProtectedDashboardGate portal="faculty" section={section} />;
}
