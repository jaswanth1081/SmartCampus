
"use client";

import { Suspense, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  GraduationCap,
  Users,
  UserRound,
  LockKeyhole,
  ArrowLeft,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";
import {
  ApiResponseError,
  dashboardPathForSession,
  isDashboardRole,
  readApiData,
  type AuthSnapshot,
  type LoginData,
} from "@/lib/auth-contract";

const portalDetails = {
  student: {
    title: "Student Portal",
    subtitle: "Your academic journey, all in one place.",
    description: "Access attendance, marks, examinations and academic services.",
    icon: GraduationCap,
    color: "from-blue-500 to-cyan-400",
    label: "Institutional Student ID",
    placeholder: "Enter your student ID",
  },
  parent: {
    title: "Parent Portal",
    subtitle: "Stay connected with your child's progress.",
    description: "Monitor academic performance and important campus updates.",
    icon: Users,
    color: "from-violet-500 to-purple-400",
    label: "Parent Account ID",
    placeholder: "Enter your parent login ID",
  },
  faculty: {
    title: "Faculty Portal",
    subtitle: "Manage academics and empower students.",
    description: "Access academic management, approvals and student support.",
    icon: UserRound,
    color: "from-emerald-500 to-teal-400",
    label: "Faculty Staff ID",
    placeholder: "Enter your staff ID",
  },
};

function LoginContent() {
  const params = useParams();
  const router = useRouter();

  const portal = String(params.portal || "");
  const details =
    portalDetails[portal as keyof typeof portalDetails];

  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  if (!details) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-6 text-white">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Portal not found</h1>
          <p className="mt-3 text-slate-400">
            The requested campus portal does not exist.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-blue-400 hover:text-blue-300"
          >
            <ArrowLeft size={17} />
            Return to Home
          </Link>
        </div>
      </main>
    );
  }

  const Icon = details.icon;

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading || !["student", "parent", "faculty"].includes(portal)) return;

    setIsLoading(true);
    setError("");
    let loginAccepted = false;
    try {
      const credential =
        portal === "faculty"
          ? { staff_id: userId.trim() }
          : { login_id: userId.trim() };
      const loginResponse = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...credential,
          password,
          portal,
        }),
        cache: "no-store",
      });
      const login = await readApiData<LoginData>(loginResponse);
      loginAccepted = true;

      const sessionResponse = await fetch("/api/auth/me", {
        cache: "no-store",
      });
      const session = await readApiData<AuthSnapshot>(sessionResponse);
      if (
        !isDashboardRole(login.role) ||
        !isDashboardRole(session.role) ||
        login.role !== session.role ||
        login.faculty_role !== session.faculty_role ||
        login.user.user_id !== session.user.user_id ||
        (portal === "faculty"
          ? session.role !== "faculty" && session.role !== "coe"
          : session.role !== portal)
      ) {
        throw new Error("The authenticated account does not match this portal.");
      }

      const verifiedDashboard = dashboardPathForSession(
        session.role,
        session.faculty_role,
      );
      if (!verifiedDashboard) {
        throw new Error("The backend returned an invalid account role.");
      }

      router.replace(verifiedDashboard);
    } catch (loginError) {
      let cleanupFailed = false;
      if (loginAccepted) {
        try {
          const logoutResponse = await fetch("/api/auth/logout", {
            method: "POST",
            cache: "no-store",
          });
          if (!logoutResponse.ok) cleanupFailed = true;
        } catch {
          cleanupFailed = true;
        }
      }

      const message =
        loginError instanceof ApiResponseError ||
        loginError instanceof Error
          ? loginError.message
          : "Unable to sign in. Please try again.";
      setError(
        cleanupFailed
          ? `${message} The session could not be cleared; please refresh and try again.`
          : message,
      );
      setIsLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080d19] px-5 py-12 text-white">

      {/* Background effects */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/[0.04] blur-[100px]" />

      <motion.div
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-full max-w-md"
      >

        {/* Back navigation */}
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={17} />
          Back to portals
        </Link>

        {/* Login card */}
        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-8 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-10">

          {/* Portal icon */}
          <div
            className={`mb-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${details.color} shadow-lg`}
          >
            <Icon size={32} className="text-white" />
          </div>

          {/* Heading */}
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-blue-400">
            Smart Campus
          </p>

          <h1 className="text-3xl font-bold tracking-tight">
            {details.title}
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            {details.subtitle}
          </p>

          <p className="mt-2 text-xs leading-5 text-slate-500">
            {details.description}
          </p>

          {/* Login form */}
          <form
            onSubmit={handleLogin}
            className="mt-9 space-y-5"
            aria-busy={isLoading}
          >

            {/* User ID */}
            <div>
              <label
                htmlFor="userId"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                {details.label}
              </label>

              <input
                id="userId"
                name="userId"
                type="text"
                autoComplete="username"
                required
                disabled={isLoading}
                value={userId}
                onChange={(event) => {
                  setUserId(event.target.value);
                  setError("");
                }}
                placeholder={details.placeholder}
                className="w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/10"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Password
              </label>

              <div className="relative">

                <LockKeyhole
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                />

                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={isLoading}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-white/10 bg-[#0b1220] py-3.5 pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/10"
                />

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-sm leading-5 text-amber-300"
              >
                {error}
              </div>
            )}

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={isLoading}
              whileHover={isLoading ? undefined : { scale: 1.02 }}
              whileTap={isLoading ? undefined : { scale: 0.98 }}
              className={`flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${details.color} py-4 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70`}
            >
              {isLoading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={18} />
                </>
              )}
            </motion.button>
          </form>

          {portal === "student" && (
            <div className="mt-5 text-center">
              <p className="text-xs text-slate-400">
                New to the portal?
              </p>
              <Link
                href="/student/register"
                className="mt-2 inline-flex items-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.05] px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:border-cyan-200/40 hover:bg-cyan-300/10"
              >
                Register / Activate Account
                <ArrowRight size={16} />
              </Link>
            </div>
          )}

          {/* Security footer */}
          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldCheck size={16} className="text-emerald-400" />
              Secure Campus Authentication
            </div>

            <p className="mt-3 text-center text-xs leading-6 text-slate-500">
              Protected access to the Smart Campus academic ecosystem.
              <br />
              Contact your institution for account assistance.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs tracking-wide text-slate-600">
          SMART CAMPUS · ACADEMIC SERVICES & STUDENT SUPPORT
        </p>
      </motion.div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080d19] text-white">
          Loading Smart Campus...
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
