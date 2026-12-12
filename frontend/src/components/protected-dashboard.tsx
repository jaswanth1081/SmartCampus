"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  CircleUserRound,
  LoaderCircle,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import {
  ApiResponseError,
  dashboardPathForSession,
  isDashboardRole,
  loginPortalForRole,
  readApiData,
  type AuthSnapshot,
  type DashboardRole,
} from "@/lib/auth-contract";
import RoleDashboard from "@/components/role-dashboard";

const portalTitles: Record<DashboardRole, string> = {
  student: "Student Dashboard",
  parent: "Parent Dashboard",
  faculty: "Faculty Dashboard",
  coe: "COE Dashboard",
};

const roleTitles: Record<DashboardRole, string> = {
  student: "Student",
  parent: "Parent",
  faculty: "Faculty",
  coe: "Controller of Examinations",
};

interface ProtectedDashboardProps {
  portal: DashboardRole;
}

export default function ProtectedDashboard({
  portal,
}: ProtectedDashboardProps) {
  const router = useRouter();
  const [session, setSession] = useState<AuthSnapshot | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSignedOut, setIsSignedOut] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        const authenticatedUser =
          await readApiData<AuthSnapshot>(response);

        if (
          !isDashboardRole(authenticatedUser.role) ||
          !authenticatedUser.user ||
          typeof authenticatedUser.user.full_name !== "string"
        ) {
          throw new Error("The backend returned an invalid session.");
        }

        const verifiedDashboard = dashboardPathForSession(
          authenticatedUser.role,
          authenticatedUser.faculty_role,
        );
        if (!verifiedDashboard) {
          throw new Error("The backend returned an invalid account role.");
        }

        if (!active) return;
        if (verifiedDashboard !== `/${portal}/dashboard`) {
          router.replace(verifiedDashboard);
          return;
        }
        setSession(authenticatedUser);
      } catch (verificationError) {
        if (!active) return;
        if (
          verificationError instanceof ApiResponseError &&
          verificationError.status === 401
        ) {
          router.replace(`/login/${loginPortalForRole(portal)}`);
          return;
        }
        setError(
          verificationError instanceof Error
            ? verificationError.message
            : "Unable to verify your campus session.",
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void verifySession();
    return () => {
      active = false;
    };
  }, [portal, retry, router]);

  async function handleLogout() {
    setIsLoggingOut(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
      await readApiData<{ message: string }>(response);
      setSession(null);
      router.replace("/");
      router.refresh();
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "Unable to complete logout.",
      );
      if (
        logoutError instanceof ApiResponseError &&
        logoutError.status === 503
      ) {
        setSession(null);
        setIsSignedOut(true);
      }
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-5 text-white">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <LoaderCircle size={20} className="animate-spin text-cyan-400" />
          Verifying your secure campus session...
        </div>
      </main>
    );
  }

  if (isSignedOut) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-5 text-white">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.05] p-8 text-center shadow-2xl backdrop-blur-xl">
          <ShieldCheck size={34} className="mx-auto text-emerald-400" />
          <h1 className="mt-5 text-2xl font-bold">Signed out on this device</h1>
          <p role="alert" className="mt-3 text-sm leading-6 text-amber-300">
            {error}
          </p>
          <Link
            href="/"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold transition hover:bg-white/15"
          >
            Return to portals <ArrowRight size={16} />
          </Link>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080d19] px-5 py-12 text-white">
        <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/15 blur-[120px]" />
        <section className="relative z-10 w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.05] p-8 shadow-2xl backdrop-blur-xl sm:p-10">
          <ShieldCheck size={32} className="text-amber-300" />
          <h1 className="mt-5 text-2xl font-bold">
            Session verification unavailable
          </h1>
          <p role="alert" className="mt-3 text-sm leading-6 text-slate-400">
            {error || "Your account could not be verified right now."}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setError("");
              setRetry((current) => current + 1);
            }}
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold transition hover:bg-white/15"
          >
            <RefreshCw size={16} /> Try again
          </button>
        </section>
      </main>
    );
  }

  const roleTitle =
    session.role === "faculty" && session.faculty_role
      ? session.faculty_role
      : roleTitles[session.role];

  if (portal !== "student") {
    return (
      <RoleDashboard
        portal={portal}
        session={session}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080d19] px-5 py-10 text-white sm:px-8">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/15 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-violet-600/15 blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/10 pb-6">
          <Link href="/" className="text-sm font-bold tracking-[0.2em] text-white">
            SMART CAMPUS
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-60"
          >
            {isLoggingOut ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <LogOut size={16} />
            )}
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </header>

        <section className="mt-12 rounded-3xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl backdrop-blur-xl sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-400">
                Authenticated portal
              </p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                {portalTitles[portal]}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                Your account and access level were verified by the Smart Campus
                backend.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.06] px-4 py-3">
              <ShieldCheck size={20} className="text-emerald-400" />
              <span className="text-sm font-medium text-emerald-200">
                Verified session
              </span>
            </div>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0b1220]/80 p-5">
              <div className="flex items-center gap-3">
                <CircleUserRound size={20} className="text-blue-300" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Signed in as
                </h2>
              </div>
              <p className="mt-4 text-lg font-semibold">{session.user.full_name}</p>
              <p className="mt-1 text-sm text-slate-400">
                {session.user.login_id}
              </p>
              <p className="mt-3 inline-flex rounded-full border border-blue-400/15 bg-blue-400/[0.08] px-3 py-1 text-xs font-medium text-blue-200">
                {roleTitle}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b1220]/80 p-5">
              <div className="flex items-center gap-3">
                <BookOpenCheck size={20} className="text-violet-300" />
                <h2 className="text-sm font-semibold text-slate-200">
                  Your campus workspace
                </h2>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-400">
                This authenticated dashboard is ready for its {roleTitle.toLowerCase()} academic
                modules. Your access is restricted to the role confirmed by the
                backend.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-cyan-400/10 bg-cyan-400/[0.04] p-5">
            <p className="text-sm font-semibold text-cyan-100">
              Dashboard modules
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Attendance, marks, schedules, notifications and academic services
              will appear here as the portal modules are connected.
            </p>
          </div>

          {error && (
            <p role="alert" className="mt-5 text-sm text-amber-300">
              {error}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
