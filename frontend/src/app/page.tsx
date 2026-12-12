
"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  GraduationCap,
  Users,
  UserRound,
  ArrowRight,
} from "lucide-react";

const portals = [
  {
    title: "Student Portal",
    role: "student",
    description: "Attendance, marks, examinations and academic services.",
    icon: GraduationCap,
  },
  {
    title: "Parent Portal",
    role: "parent",
    description: "Track your child's academic progress and updates.",
    icon: Users,
  },
  {
    title: "Faculty Portal",
    role: "faculty",
    description: "Academic management, approvals and student support.",
    icon: UserRound,
  },
];

export default function Home() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080d19] px-6 py-16 text-white">
      <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />

      <div className="relative z-10 w-full max-w-6xl">
        <header className="mb-20 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/30 bg-blue-500/10">
            <GraduationCap size={34} className="text-blue-400" />
          </div>

          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.35em] text-blue-400">
            Integrated Campus Ecosystem
          </p>

          <h1 className="text-5xl font-bold tracking-tight md:text-7xl">
            Smart <span className="text-blue-400">Campus.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-400">
            One connected platform for academic services, communication
            and student support.
          </p>
        </header>

        <section className="grid gap-6 md:grid-cols-3">
          {portals.map((portal, index) => {
            const Icon = portal.icon;

            return (
              <motion.div
                key={portal.role}
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.15 }}
                whileHover={{ y: -8 }}
              >
                <Link
                  href={`/login/${portal.role}`}
                  className="group block rounded-3xl border border-white/10 bg-white/[0.04] p-8 backdrop-blur-xl transition-colors hover:border-blue-400/50 hover:bg-blue-500/[0.08]"
                >
                  <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
                    <Icon size={28} />
                  </div>

                  <h2 className="text-2xl font-semibold">
                    {portal.title}
                  </h2>

                  <p className="mt-4 min-h-14 text-sm leading-6 text-slate-400">
                    {portal.description}
                  </p>

                  <div className="mt-8 flex items-center gap-2 text-sm font-semibold text-blue-400">
                    Continue
                    <ArrowRight
                      size={17}
                      className="transition-transform group-hover:translate-x-2"
                    />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </section>

        <footer className="mt-16 text-center text-xs tracking-wide text-slate-500">
          SMART CAMPUS · ACADEMIC SERVICES & STUDENT SUPPORT
        </footer>
      </div>
    </main>
  );
}
