import Link from "next/link";
import { Suspense } from "react";
import { LoaderCircle } from "lucide-react";

import { verifyDashboardSession } from "@/lib/server-auth";
import type { DashboardRole } from "@/lib/auth-contract";
import ProtectedDashboard from "@/components/protected-dashboard";
import StudentDashboard from "@/components/student-dashboard";

interface ProtectedDashboardGateProps {
  portal: DashboardRole;
  section?: string;
}

export default function ProtectedDashboardGate({
  portal,
  section,
}: ProtectedDashboardGateProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-5 text-white">
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <LoaderCircle size={20} className="animate-spin text-cyan-400" />
            Verifying your secure campus session...
          </div>
        </main>
      }
    >
      <VerifiedDashboard portal={portal} section={section} />
    </Suspense>
  );
}

async function VerifiedDashboard({
  portal,
  section,
}: ProtectedDashboardGateProps) {
  const result = await verifyDashboardSession(portal);
  if ("error" in result) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-5 text-white">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.05] p-8 text-center shadow-2xl backdrop-blur-xl">
          <h1 className="text-2xl font-bold">
            Session verification unavailable
          </h1>
          <p role="alert" className="mt-3 text-sm leading-6 text-slate-400">
            {result.error}
          </p>
          <Link
            href="/"
            className="mt-7 inline-flex rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold transition hover:bg-white/15"
          >
            Return to portals
          </Link>
        </section>
      </main>
    );
  }

  if (portal === "student") {
    return (
      <StudentDashboard
        session={result.session}
        initialSection={section}
      />
    );
  }

  return <ProtectedDashboard portal={portal} />;
}
