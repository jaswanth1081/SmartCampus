"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  ApiResponseError,
  readApiData,
} from "@/lib/auth-contract";

interface StudentPreview {
  full_name: string;
  register_number: string;
  department: string | null;
  batch: string | null;
  academic_year: string | null;
  semester: number | null;
  college_email: string | null;
}

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/10 disabled:opacity-60";

function messageFor(error: unknown) {
  if (error instanceof ApiResponseError || error instanceof Error) {
    return error.message;
  }
  return "We could not complete this request. Please try again.";
}

function StepIndicator({
  current,
  emailVerificationAvailable,
}: {
  current: number;
  emailVerificationAvailable: boolean;
}) {
  const steps = [
    "Verify record",
    emailVerificationAvailable ? "Confirm email" : "Review record",
    "Create password",
  ];
  return (
    <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Activation steps">
      {steps.map((step, index) => {
        const number = index + 1;
        const complete = number < current;
        const active = number === current;
        return (
          <li
            key={step}
            className={`border-t-2 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] sm:text-xs ${
              active || complete
                ? "border-cyan-400 text-cyan-200"
                : "border-white/10 text-slate-500"
            }`}
          >
            <span className="mr-1.5">{complete ? "✓" : `0${number}`}</span>
            {step}
          </li>
        );
      })}
    </ol>
  );
}

function StudentRecord({ student }: { student: StudentPreview }) {
  const details = [
    { label: "Official register number", value: student.register_number, icon: BadgeCheck },
    { label: "Department", value: student.department, icon: Building2 },
    { label: "Batch", value: student.batch, icon: GraduationCap },
    { label: "Academic year", value: student.academic_year, icon: CalendarDays },
    {
      label: "Current semester",
      value: student.semester === null ? null : `Semester ${student.semester}`,
      icon: BookOpen,
    },
    { label: "College email", value: student.college_email, icon: Mail },
  ];

  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.035] p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-200">
          <UserRound size={19} />
        </div>
        <div>
          <p className="text-xs text-slate-400">Verified student record</p>
          <h2 className="font-semibold text-white">{student.full_name}</h2>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {details.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl bg-black/15 p-3">
            <dt className="flex items-center gap-2 text-[11px] text-slate-400">
              <Icon size={13} className="text-cyan-300" />
              {label}
            </dt>
            <dd className="mt-1.5 break-words text-sm text-slate-100">
              {value || "Not available in the college record"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function StudentRegistrationPage() {
  const [step, setStep] = useState<"verify" | "confirm" | "record" | "done">(
    "verify",
  );
  const [registerNumber, setRegisterNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [emailVerificationAvailable, setEmailVerificationAvailable] =
    useState(true);
  const [developmentMode, setDevelopmentMode] = useState(false);
  const [code, setCode] = useState("");
  const [student, setStudent] = useState<StudentPreview | null>(null);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(
    event: FormEvent<HTMLFormElement>,
    action: "verify" | "confirm" | "activate",
    body: Record<string, string>,
  ) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/student-activation/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });

      if (action === "verify") {
        const result = await readApiData<{
          challenge_id: string;
          email_verification_available: boolean;
          development_mode: boolean;
        }>(response);
        setChallengeId(result.challenge_id);
        setEmailVerificationAvailable(result.email_verification_available);
        setDevelopmentMode(result.development_mode);
        setDateOfBirth("");
        setStep("confirm");
      } else if (action === "confirm") {
        const result = await readApiData<{ student: StudentPreview }>(response);
        setStudent(result.student);
        setCode("");
        setStep("record");
      } else {
        await readApiData<{ activated: boolean }>(response);
        setPassword("");
        setPasswordConfirmation("");
        setStep("done");
      }
    } catch (requestError) {
      setError(messageFor(requestError));
    } finally {
      setBusy(false);
    }
  }

  const stepNumber = step === "verify" ? 1 : step === "confirm" ? 2 : 3;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080d19] px-5 py-10 text-white">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />

      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-2xl"
      >
        <Link
          href="/login/student"
          className="mb-7 inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to student sign in
        </Link>

        <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-6 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-9">
          <div className="mb-7 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 shadow-lg shadow-cyan-950/30">
              {step === "done" ? (
                <CheckCircle2 size={28} />
              ) : (
                <GraduationCap size={29} />
              )}
            </div>
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-cyan-300">
                Smart Campus · Student Services
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {step === "done" ? "Account activated" : "Activate your account"}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {step === "done"
                  ? "Your student account is ready. Sign in with your official register number."
                  : "Verify your college record to create secure access to your student portal."}
              </p>
            </div>
          </div>

          {step !== "done" && (
            <StepIndicator
              current={stepNumber}
              emailVerificationAvailable={emailVerificationAvailable}
            />
          )}

          {step === "verify" && (
            <form
              onSubmit={(event) =>
                submit(event, "verify", {
                  register_number: registerNumber.trim(),
                  date_of_birth: dateOfBirth,
                })
              }
              className="space-y-5"
              aria-busy={busy}
            >
              <div>
                <label htmlFor="register-number" className="mb-2 block text-sm font-medium text-slate-300">
                  Official college register number
                </label>
                <input
                  id="register-number"
                  name="register_number"
                  autoComplete="username"
                  required
                  maxLength={50}
                  disabled={busy}
                  value={registerNumber}
                  onChange={(event) => setRegisterNumber(event.target.value)}
                  placeholder="Enter your official register number"
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="date-of-birth" className="mb-2 block text-sm font-medium text-slate-300">
                  Date of birth
                </label>
                <input
                  id="date-of-birth"
                  name="date_of_birth"
                  type="date"
                  autoComplete="bday"
                  required
                  disabled={busy}
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  className={fieldClass}
                />
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Your date of birth is used only to verify your college record and is never displayed.
                </p>
              </div>
              <div className="rounded-xl border border-cyan-300/10 bg-cyan-300/[0.04] p-4 text-xs leading-5 text-slate-400">
                Eligible production accounts receive a code at the college email on file. When email verification is unavailable in development, only clearly marked fictional test records can continue.
              </div>
              {error && <ErrorMessage message={error} />}
              <SubmitButton busy={busy} label="Verify college record" />
            </form>
          )}

          {step === "confirm" && (
            <form
              onSubmit={(event) =>
                submit(event, "confirm", {
                  challenge_id: challengeId,
                  code: emailVerificationAvailable ? code : "",
                })
              }
              className="space-y-5"
              aria-busy={busy}
            >
              {emailVerificationAvailable ? (
                <>
                  <div className="rounded-xl border border-cyan-300/10 bg-cyan-300/[0.04] p-4 text-sm leading-6 text-slate-300">
                    If your details matched an eligible student record, enter the six-digit code sent to the college email on file. If no code arrives, contact the registrar.
                  </div>
                  <div>
                    <label htmlFor="activation-code" className="mb-2 block text-sm font-medium text-slate-300">
                      One-time verification code
                    </label>
                    <input
                      id="activation-code"
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      disabled={busy}
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Enter 6-digit code"
                      className={`${fieldClass} text-center text-lg tracking-[0.4em]`}
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.05] p-4 text-sm leading-6 text-amber-100">
                  Email verification is unavailable in this development environment. The no-email path accepts only seeded fictional <code>DEV-TEST-*</code> records; other records remain ineligible. Student details will appear only after the supplied DOB matches a test record.
                </div>
              )}
              {error && <ErrorMessage message={error} />}
              <SubmitButton
                busy={busy}
                label={
                  emailVerificationAvailable
                    ? "Confirm college email"
                    : "Continue with development record"
                }
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setChallengeId("");
                  setCode("");
                  setError("");
                  setStep("verify");
                }}
                className="w-full text-center text-xs text-slate-400 transition hover:text-cyan-200 disabled:opacity-50"
              >
                Start over with different details
              </button>
            </form>
          )}

          {step === "record" && student && (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.05] p-4 text-sm text-emerald-100">
                <ShieldCheck size={18} />
                {developmentMode
                  ? "Fictional development record verified. Review it before continuing."
                  : "College email verified. Review the existing college record before continuing."}
              </div>
              <StudentRecord student={student} />
              <form
                onSubmit={(event) =>
                  submit(event, "activate", {
                    challenge_id: challengeId,
                    password,
                    password_confirmation: passwordConfirmation,
                  })
                }
                className="mt-7 space-y-5"
                aria-busy={busy}
              >
                <div>
                  <label htmlFor="new-password" className="mb-2 block text-sm font-medium text-slate-300">
                    Create password
                  </label>
                  <div className="relative">
                    <LockKeyhole size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={10}
                      maxLength={256}
                      required
                      disabled={busy}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Create a strong password"
                      className={`${fieldClass} pl-11`}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Use 10–256 characters with uppercase, lowercase, and a number.
                  </p>
                </div>
                <div>
                  <label htmlFor="confirm-password" className="mb-2 block text-sm font-medium text-slate-300">
                    Confirm password
                  </label>
                  <div className="relative">
                    <KeyRound size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      id="confirm-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={10}
                      maxLength={256}
                      required
                      disabled={busy}
                      value={passwordConfirmation}
                      onChange={(event) => setPasswordConfirmation(event.target.value)}
                      placeholder="Re-enter your password"
                      className={`${fieldClass} pl-11`}
                    />
                  </div>
                </div>
                {error && <ErrorMessage message={error} />}
                <SubmitButton busy={busy} label="Activate student account" />
              </form>
            </>
          )}

          {step === "done" && (
            <div className="space-y-5">
              <div className="rounded-xl border border-emerald-300/15 bg-emerald-300/[0.05] p-4 text-sm leading-6 text-emerald-100">
                Your verified college profile remains unchanged. Sign in with your official register number and the password you just created.
              </div>
              <Link
                href="/login/student"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-400 py-4 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
              >
                Go to student sign in
                <ArrowRight size={18} />
              </Link>
            </div>
          )}
        </div>

        {step !== "done" && (
          <div className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-slate-500">
            <ShieldCheck size={15} className="text-emerald-400" />
            Your academic identity is read from the college record and cannot be edited here.
          </div>
        )}
      </motion.section>
    </main>
  );
}

function ErrorMessage({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-sm leading-5 text-amber-300"
    >
      {message}
    </div>
  );
}

function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return (
    <motion.button
      type="submit"
      disabled={busy}
      whileHover={busy ? undefined : { scale: 1.01 }}
      whileTap={busy ? undefined : { scale: 0.98 }}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-400 py-4 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {busy ? (
        <>
          <LoaderCircle size={18} className="animate-spin" />
          Please wait...
        </>
      ) : (
        <>
          {label}
          <ArrowRight size={18} />
        </>
      )}
    </motion.button>
  );
}
