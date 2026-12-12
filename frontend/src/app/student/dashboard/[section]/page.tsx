import { Suspense } from "react";
import { notFound } from "next/navigation";

import ProtectedDashboardGate from "@/components/protected-dashboard-gate";
import { isStudentSection } from "@/lib/student-dashboard-sections";

export default function StudentDashboardSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#0b1020] text-sm text-slate-300">
          Loading student workspace…
        </main>
      }
    >
      <ResolvedStudentSection params={params} />
    </Suspense>
  );
}

async function ResolvedStudentSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isStudentSection(section) || section === "overview") {
    notFound();
  }
  return <ProtectedDashboardGate portal="student" section={section} />;
}
