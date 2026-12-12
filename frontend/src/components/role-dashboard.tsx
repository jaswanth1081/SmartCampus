"use client";

import {
  Activity,
  AlertCircle,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Search,
  Shield,
  Sun,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { AuthSnapshot } from "@/lib/auth-contract";
import {
  coeSections,
  facultySections,
  parentSections,
} from "@/lib/portal-sections";

type Portal = "parent" | "faculty" | "coe";
type RecordValue = Record<string, unknown>;
type Column = { key: string; label: string };
type IconType = typeof LayoutDashboard;

const iconBySection: Record<string, IconType> = {
  overview: LayoutDashboard,
  attendance: Activity,
  "attendance-monitoring": Activity,
  "subject-attendance": Activity,
  "my-students": Users,
  "attendance-management": ClipboardCheck,
  "internal-marks": Award,
  "internal-marks-management": Award,
  "semester-results": GraduationCap,
  "sgpa-cgpa": GraduationCap,
  "subject-management": BookOpen,
  "examination-management": CalendarDays,
  "examination-schedules": CalendarDays,
  "examination-updates": CalendarDays,
  "faculty-availability": Activity,
  "faculty-locator": MapPin,
  timetable: CalendarDays,
  arrears: AlertCircle,
  "arrear-management": AlertCircle,
  approvals: Shield,
  "academic-permissions": Shield,
  "request-tracking": ClipboardCheck,
  "student-requests": ClipboardCheck,
  notifications: Bell,
  "academic-reports": FileText,
  reports: FileText,
  "audit-logs": FileCheck2,
  "hall-tickets": FileText,
  "question-papers": BookOpen,
  "hardware-submissions": ClipboardCheck,
  helpdesk: ClipboardCheck,
  announcements: Bell,
  "results-management": Award,
};

const labels: Record<string, string> = {
  overview: "Overview",
  "attendance-monitoring": "Attendance monitoring",
  "internal-marks": "Internal marks",
  "semester-results": "Semester results",
  "sgpa-cgpa": "SGPA / CGPA",
  arrears: "Arrears",
  timetable: "Timetable",
  "examination-updates": "Examination updates",
  "request-tracking": "Request tracking",
  notifications: "Notifications",
  "academic-reports": "Academic reports",
  "my-students": "My students",
  "attendance-management": "Attendance management",
  "internal-marks-management": "Internal marks management",
  "subject-management": "Subject management",
  "student-requests": "Student requests",
  approvals: "Approvals",
  "academic-permissions": "Academic permissions",
  "faculty-availability": "Faculty availability",
  "faculty-locator": "Faculty locator information",
  "hardware-submissions": "Hardware submission reviews",
  helpdesk: "Helpdesk management",
  announcements: "Announcements",
  reports: "Reports",
  "examination-management": "Examination management",
  "examination-schedules": "Examination schedules",
  "hall-tickets": "Hall ticket management",
  "results-management": "Results management",
  "arrear-management": "Arrear management",
  "question-papers": "Question paper management",
  "audit-logs": "Audit logs",
};

const unsupported: Partial<Record<string, string>> = {
  "sgpa-cgpa":
    "The backend does not define a grade-point conversion policy or publish SGPA/CGPA values. The linked student's marks and results remain available on their records pages.",
  "hall-tickets":
    "There is no hall-ticket model, generation process, or download API in the current backend.",
  "question-papers":
    "There is no question-paper repository or management API in the current backend.",
  "hardware-submissions":
    "There is no hardware-submission record, review workflow, or faculty API in the current backend.",
  announcements:
    "There is no faculty announcement API in the current backend. COE can send authenticated notifications using the existing notification endpoint.",
  notifications:
    "There is no faculty notification inbox endpoint in the current backend.",
};

const dataPlans: Record<Portal, Record<string, string[]>> = {
  parent: {
    overview: ["performance", "attendance", "examinations", "notifications", "requests"],
    "attendance-monitoring": ["attendance"],
    "internal-marks": ["marks"],
    "semester-results": ["semester-marks", "results"],
    "sgpa-cgpa": ["semester-marks"],
    arrears: ["arrears"],
    timetable: ["timetable"],
    "examination-updates": ["examinations"],
    "request-tracking": ["requests"],
    notifications: ["notifications"],
    "academic-reports": ["performance"],
  },
  faculty: {
    overview: ["profile", "subjects", "students", "requests"],
    "my-students": ["students", "subjects"],
    "attendance-management": ["subjects", "students"],
    "internal-marks-management": ["subjects", "students", "assessments"],
    "subject-management": ["subjects"],
    "student-requests": ["requests"],
    approvals: ["requests"],
    "academic-permissions": ["requests"],
    "faculty-availability": ["profile"],
    "faculty-locator": ["profile"],
    "hardware-submissions": [],
    helpdesk: ["queries"],
    announcements: [],
    notifications: [],
    reports: ["profile", "subjects", "students", "requests", "queries"],
  },
  coe: {
    overview: ["dashboard", "examinations", "results", "approvals"],
    "examination-management": ["examinations", "subjects"],
    "examination-schedules": ["examinations"],
    "hall-tickets": [],
    "results-management": ["results", "examinations", "subjects"],
    "arrear-management": ["results"],
    "academic-permissions": ["approvals"],
    approvals: ["approvals"],
    "question-papers": [],
    reports: ["dashboard", "faculty-activity", "results"],
    "audit-logs": ["audit-logs"],
  },
};

const parentChildModules: Record<string, string[]> = {
  overview: ["performance", "examinations", "notifications", "requests"],
  "attendance-monitoring": ["attendance"],
  "internal-marks": ["marks"],
  "semester-results": ["semester-marks", "results"],
  "sgpa-cgpa": ["semester-marks"],
  arrears: ["arrears"],
  timetable: ["timetable"],
  "examination-updates": ["examinations"],
  "request-tracking": ["requests"],
  notifications: ["notifications"],
  "academic-reports": ["performance"],
};

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function records(value: unknown): RecordValue[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function getValue(record: RecordValue, path: string): unknown {
  let value: unknown = record;
  for (const segment of path.split(".")) {
    if (!isRecord(value)) return undefined;
    value = value[segment];
  }
  return value;
}

function text(value: unknown, fallback = "—"): string {
  if (typeof value === "string" && value.length) return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return fallback;
}

function displayDate(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(parsed);
}

function displayTime(value: unknown) {
  return typeof value === "string" ? value.slice(0, 5) : "—";
}

async function fetchPortal<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/portal/${path}`, {
    ...init,
    cache: "no-store",
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The campus service returned an invalid response.");
  }
  if (
    !isRecord(payload) ||
    payload.status !== "success" ||
    !("data" in payload)
  ) {
    throw new Error(
      isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : "Unable to load this portal module.",
    );
  }
  if (!response.ok) throw new Error("Unable to load this portal module.");
  return payload.data as T;
}

function apiPath(portal: Portal, route: string, childId: string) {
  if (portal === "parent") {
    return `parent/child/${childId}/${route}`;
  }
  return `${portal}/${route}`;
}

function formatRoutePath(portal: Portal, section: string, childId: string) {
  if (portal === "parent") {
    const modules = parentChildModules[section] ?? [];
    return childId ? modules.map((module) => apiPath(portal, module, childId)) : [];
  }
  return dataPlans[portal][section] ?? [];
}

function sectionPath(portal: Portal, section: string) {
  const base = `/${portal}/dashboard`;
  if (section === "overview") return base;
  return `${base}/${section}`;
}

function makePortalPath(portal: Portal, route: string) {
  if (portal === "parent" && route.startsWith("parent/")) return route;
  return route;
}

function Metric({
  title,
  value,
  note,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  note: string;
  icon: IconType;
  color: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-slate-500">{title}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{value}</p>
        </div>
        <span className={`rounded-xl p-2.5 ${color}`}><Icon size={17} /></span>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">{note}</p>
    </motion.div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="mb-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
        {description && <p className="mt-1 text-xs leading-5 text-slate-400">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function RecordTable({
  items,
  columns,
  search,
  filterKey,
  filterLabel = "All",
}: {
  items: RecordValue[];
  columns: Column[];
  search: string;
  filterKey?: string;
  filterLabel?: string;
}) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("all");
  const options = useMemo(
    () =>
      filterKey
        ? Array.from(
            new Set(items.map((item) => text(getValue(item, filterKey), ""))),
          )
            .filter(Boolean)
            .sort()
        : [],
    [filterKey, items],
  );
  const filtered = items.filter((item) => {
    const matchesText =
      !search.trim() ||
      columns.some((column) =>
        text(getValue(item, column.key), "").toLowerCase().includes(search.trim().toLowerCase()),
      );
    const matchesFilter =
      !filterKey || filter === "all" || text(getValue(item, filterKey)) === filter;
    return matchesText && matchesFilter;
  });
  const pageSize = 7;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  return (
    <div>
      {filterKey && options.length > 0 && (
        <label className="mb-3 inline-flex items-center gap-2 text-xs text-slate-500">
          Filter
          <select
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(0);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">{filterLabel}</option>
            {options.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-[10px] uppercase tracking-[0.12em] text-slate-400 dark:border-slate-800">
              {columns.map((column) => <th key={column.key} className="px-3 py-3 font-semibold">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visible.map((item, index) => (
              <tr key={text(item.id ?? item.request_id ?? item.exam_id ?? item.student_id, String(index))} className="border-b border-slate-50 last:border-0 dark:border-slate-800/80">
                {columns.map((column) => (
                  <td key={column.key} className="px-3 py-3.5 text-slate-700 dark:text-slate-300">
                    {column.key.endsWith("_date") || column.key.endsWith("_at") || column.key === "date"
                      ? displayDate(getValue(item, column.key))
                      : column.key.endsWith("_time")
                        ? displayTime(getValue(item, column.key))
                        : text(getValue(item, column.key))}
                  </td>
                ))}
              </tr>
            ))}
            {!visible.length && (
              <tr><td colSpan={columns.length} className="px-3 py-10 text-center text-slate-400">{items.length ? "No records match this filter." : "No records have been published."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px] text-slate-400 dark:border-slate-800">
        <span>{filtered.length ? `${currentPage * pageSize + 1}–${Math.min((currentPage + 1) * pageSize, filtered.length)} of ${filtered.length}` : "0 records"}</span>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40 dark:border-slate-700"><ChevronLeft size={14} /></button>
          <span>{currentPage + 1} / {pages}</span>
          <button type="button" aria-label="Next page" disabled={currentPage >= pages - 1} onClick={() => setPage((value) => Math.min(pages - 1, value + 1))} className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40 dark:border-slate-700"><ChevronRight size={14} /></button>
        </div>
      </div>
    </div>
  );
}

function Message({ text: message, isError = false }: { text: string; isError?: boolean }) {
  if (!message) return null;
  return <p role={isError ? "alert" : "status"} className={`text-xs ${isError ? "text-rose-600" : "text-emerald-600"}`}>{message}</p>;
}

function UnsupportedPanel({ section }: { section: string }) {
  return (
    <Panel title={labels[section] ?? "Module unavailable"}>
      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
        <AlertCircle size={17} className="mt-0.5 shrink-0" />
        <p className="text-xs leading-5">{unsupported[section] ?? "The current backend does not expose this module."}</p>
      </div>
    </Panel>
  );
}

function ReviewQueue({
  items,
  portal,
  onComplete,
}: {
  items: RecordValue[];
  portal: "faculty" | "coe";
  onComplete: () => void;
}) {
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    setBusy(id);
    setMessage("");
    setError("");
    try {
      const path =
        portal === "faculty"
          ? `faculty/requests/${id}/decision`
          : `coe/approvals/${id}/decision`;
      await fetchPortal(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          comments: comments[id] ?? "",
        }),
      });
      setMessage(`Request ${decision.toLowerCase()} and recorded in the audit history.`);
      onComplete();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : "Decision failed.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <Message text={message} />
      <Message text={error} isError />
      {items.length ? items.map((item) => {
        const id = text(item.request_id);
        return (
          <article key={id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{text(item.subject, text(item.request_type))}</h3>
                <p className="mt-1 text-[10px] text-slate-400">#{id} · {text(item.register_number)} · {text(item.request_type)} · {displayDate(item.created_at)}</p>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">{text(item.status, "PENDING")}</span>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-500">{text(item.description)}</p>
            <textarea
              aria-label={`Remarks for request ${id}`}
              value={comments[id] ?? ""}
              onChange={(event) => setComments((current) => ({ ...current, [id]: event.target.value }))}
              maxLength={2000}
              rows={2}
              placeholder="Review remarks (optional)"
              className="mt-3 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" disabled={busy === id} onClick={() => void decide(id, "REJECTED")} className="rounded-lg border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700 disabled:opacity-50 dark:border-rose-900/60 dark:text-rose-300">Reject</button>
              <button type="button" disabled={busy === id} onClick={() => void decide(id, "APPROVED")} className="rounded-lg bg-indigo-600 px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50">{busy === id ? "Saving…" : "Approve"}</button>
            </div>
          </article>
        );
      }) : <EmptyState text="There are no pending requests in this review stage." />}
    </div>
  );
}

function FacultyAttendanceForm({
  subjects,
  students,
  onComplete,
}: {
  subjects: RecordValue[];
  students: RecordValue[];
  onComplete: () => void;
}) {
  const [subjectId, setSubjectId] = useState(text(subjects[0]?.subject_id, ""));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const enrolled = students.filter(
    (student) => text(getValue(student, "subject.subject_id")) === subjectId,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const subjectId = text(formData.get("subject_id"), "");
    const entries = enrolled.map((student) => ({
      student_id: Number(student.student_id),
      status: formData.get(`status-${text(student.student_id)}`),
    }));
    if (!entries.length) {
      setError("No enrolled students were returned for this subject.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fetchPortal("faculty/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: Number(subjectId),
          date: formData.get("date"),
          hour_number: Number(formData.get("hour_number")),
          topic: formData.get("topic"),
          records: entries,
        }),
      });
      setMessage(`Attendance recorded for ${entries.length} students.`);
      form.reset();
      onComplete();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to record attendance.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Record class attendance" description="Only students registered in a subject allocated to you are shown.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Subject"><select name="subject_id" required value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className={inputClass}><option value="" disabled>Select subject</option>{subjects.map((subject) => <option key={text(subject.subject_id)} value={text(subject.subject_id)}>{text(subject.subject_code)} · {text(subject.subject_name)}</option>)}</select></FormField>
          <FormField label="Session date"><input name="date" type="date" required className={inputClass} /></FormField>
          <FormField label="Hour number"><input name="hour_number" type="number" min="1" max="24" required className={inputClass} /></FormField>
          <FormField label="Topic"><input name="topic" maxLength={200} className={inputClass} /></FormField>
        </div>
        <Panel title="Enrolled students">
          {enrolled.length ? <div className="max-h-72 space-y-2 overflow-auto">
            {enrolled.map((student) => (
              <div key={`${text(getValue(student, "subject.subject_id"))}-${text(student.student_id)}`} className="grid grid-cols-1 items-center gap-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800 sm:grid-cols-[1fr_150px]">
                <span className="text-slate-700 dark:text-slate-200">{text(student.register_number)} · {text(student.full_name)}</span>
                <select name={`status-${text(student.student_id)}`} className={inputClass}>
                  <option value="PRESENT">Present</option><option value="ABSENT">Absent</option><option value="LATE">Late</option><option value="EXCUSED">Excused</option>
                </select>
              </div>
            ))}
          </div> : <EmptyState text="Select a subject allocation with enrolled students." />}
        </Panel>
        <Message text={message} /><Message text={error} isError />
        <SubmitButton busy={busy} label="Save attendance" />
      </form>
    </Panel>
  );
}

function FacultyMarksManager({
  subjects,
  students,
  assessments,
  onComplete,
}: {
  subjects: RecordValue[];
  students: RecordValue[];
  assessments: RecordValue[];
  onComplete: () => void;
}) {
  const [assessmentId, setAssessmentId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const selectedAssessment = assessments.find(
    (assessment) => text(assessment.assessment_id) === assessmentId,
  );
  const selectedSubjectId = selectedAssessment
    ? text(getValue(selectedAssessment, "subject.subject_id"))
    : "";
  const enrolled = students.filter(
    (student) => text(getValue(student, "subject.subject_id")) === selectedSubjectId,
  );
  async function createAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fetchPortal("faculty/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: Number(formData.get("subject_id")),
          assessment_name: formData.get("assessment_name"),
          assessment_type: formData.get("assessment_type"),
          maximum_marks: Number(formData.get("maximum_marks")),
          assessment_date: formData.get("assessment_date") || null,
        }),
      });
      setMessage("Assessment created.");
      form.reset();
      onComplete();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to create assessment.");
    } finally {
      setBusy(false);
    }
  }
  async function recordMarks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const selectedId = text(formData.get("assessment_id"), "");
    const assessment = assessments.find((item) => text(item.assessment_id) === selectedId);
    if (!assessment) {
      setError("Choose an assessment allocated to your subject.");
      return;
    }
    const marks = enrolled.flatMap((student) => {
      const score = formData.get(`mark-${text(student.student_id)}`);
      if (score === null || String(score).trim() === "") return [];
      return [{
        student_id: Number(student.student_id),
        marks_obtained: Number(score),
        remarks: formData.get(`remark-${text(student.student_id)}`),
      }];
    });
    if (!marks.length) {
      setError("Enter marks for at least one registered student.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fetchPortal("faculty/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessment_id: Number(selectedId), marks }),
      });
      setMessage(`${marks.length} marks saved.`);
      form.reset();
      onComplete();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to record marks.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title="Create assessment" description="The subject must be allocated to your faculty profile.">
        <form onSubmit={createAssessment} className="space-y-3">
          <FormField label="Subject"><select name="subject_id" required defaultValue="" className={inputClass}><option value="" disabled>Select subject</option>{subjects.map((subject) => <option key={text(subject.subject_id)} value={text(subject.subject_id)}>{text(subject.subject_code)} · {text(subject.subject_name)}</option>)}</select></FormField>
          <FormField label="Assessment name"><input name="assessment_name" required maxLength={100} className={inputClass} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Type"><input name="assessment_type" maxLength={30} className={inputClass} /></FormField>
            <FormField label="Maximum marks"><input name="maximum_marks" type="number" min="0.01" step="0.01" required className={inputClass} /></FormField>
          </div>
          <FormField label="Assessment date"><input name="assessment_date" type="date" className={inputClass} /></FormField>
          <Message text={message} /><Message text={error} isError />
          <SubmitButton busy={busy} label="Create assessment" />
        </form>
      </Panel>
      <Panel title="Enter student marks" description="Scores are validated against the assessment maximum by Flask.">
        <form onSubmit={recordMarks} className="space-y-3">
          <FormField label="Assessment"><select name="assessment_id" required value={assessmentId} onChange={(event) => setAssessmentId(event.target.value)} className={inputClass}><option value="" disabled>Select assessment</option>{assessments.map((assessment) => <option key={text(assessment.assessment_id)} value={text(assessment.assessment_id)}>{text(getValue(assessment, "subject.subject_code"))} · {text(assessment.assessment_name)}</option>)}</select></FormField>
          {enrolled.length ? <div className="max-h-72 space-y-2 overflow-auto">
            {enrolled.map((student) => (
              <div key={`${text(getValue(student, "subject.subject_id"))}-${text(student.student_id)}`} className="grid grid-cols-[1fr_100px] items-center gap-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800">
                <span className="truncate text-slate-700 dark:text-slate-200">{text(student.register_number)} · {text(student.full_name)}</span>
                <input name={`mark-${text(student.student_id)}`} aria-label={`Marks for ${text(student.register_number)}`} type="number" min="0" step="0.01" placeholder="Score" className={inputClass} />
                <input name={`remark-${text(student.student_id)}`} aria-label={`Remarks for ${text(student.register_number)}`} maxLength={2000} placeholder="Optional remarks" className={`${inputClass} col-span-2`} />
              </div>
            ))}
          </div> : <EmptyState text="No registered students are available for mark entry." />}
          <Message text={message} /><Message text={error} isError />
          <SubmitButton busy={busy} label="Save marks" />
        </form>
      </Panel>
    </div>
  );
}

const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-950";

function FormField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-[11px] font-medium text-slate-500">{label}{children}</label>;
}

function SubmitButton({ busy, label }: { busy: boolean; label: string }) {
  return <button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50">{busy ? "Saving…" : label}</button>;
}

function EmptyState({ text: message }: { text: string }) {
  return <div className="rounded-xl border border-dashed border-slate-200 px-4 py-9 text-center text-xs leading-5 text-slate-400 dark:border-slate-700">{message}</div>;
}

function CoeExamManager({
  exams,
  subjects,
  onComplete,
}: {
  exams: RecordValue[];
  subjects: RecordValue[];
  onComplete: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fetchPortal("coe/examinations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exam_name: data.get("exam_name"),
          exam_type: data.get("exam_type"),
          semester: Number(data.get("semester")),
          subject_id: Number(data.get("subject_id")),
          exam_date: data.get("exam_date") || null,
          start_time: data.get("start_time") || null,
          end_time: data.get("end_time") || null,
          venue: data.get("venue"),
        }),
      });
      setMessage("Examination schedule created.");
      form.reset();
      onComplete();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to create schedule.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
      <Panel title="Schedule an examination" description="Examination details are validated and saved by the COE API.">
        <form onSubmit={submit} className="space-y-3">
          <FormField label="Examination name"><input name="exam_name" required maxLength={150} className={inputClass} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Type"><input name="exam_type" maxLength={30} className={inputClass} /></FormField>
            <FormField label="Semester"><input name="semester" type="number" min="1" max="12" required className={inputClass} /></FormField>
          </div>
          <FormField label="Subject"><select name="subject_id" required defaultValue="" className={inputClass}><option value="" disabled>Select subject</option>{subjects.map((subject) => <option key={text(subject.subject_id)} value={text(subject.subject_id)}>{text(subject.subject_code)} · {text(subject.subject_name)}</option>)}</select></FormField>
          <FormField label="Date"><input name="exam_date" type="date" className={inputClass} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Starts"><input name="start_time" type="time" className={inputClass} /></FormField>
            <FormField label="Ends"><input name="end_time" type="time" className={inputClass} /></FormField>
          </div>
          <FormField label="Venue"><input name="venue" maxLength={100} className={inputClass} /></FormField>
          <Message text={message} /><Message text={error} isError />
          <SubmitButton busy={busy} label="Publish schedule" />
        </form>
      </Panel>
      <Panel title="Scheduled examinations" description={`${exams.length} schedule records`}>
        <RecordTable items={exams} search="" columns={[
          { key: "exam_date", label: "Date" },
          { key: "exam_name", label: "Examination" },
          { key: "exam_type", label: "Type" },
          { key: "subject.subject_code", label: "Subject" },
          { key: "start_time", label: "Starts" },
          { key: "venue", label: "Venue" },
        ]} />
      </Panel>
    </div>
  );
}

function CoeAttendanceManager({ exams }: { exams: RecordValue[] }) {
  const [examId, setExamId] = useState("");
  const [students, setStudents] = useState<RecordValue[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function chooseExam(id: string) {
    setExamId(id);
    setStudents([]);
    setError("");
    if (!id) return;
    try {
      const value = await fetchPortal<unknown>(`coe/examinations/${id}/students`);
      setStudents(records(value));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load examination students.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    if (!examId || !students.length) {
      setError("Select an examination with registered students.");
      return;
    }
    const attendanceRecords = students.map((student) => ({
      student_id: Number(student.student_id),
      status: formData.get(`attendance-${text(student.student_id)}`),
      remarks: formData.get(`remarks-${text(student.student_id)}`),
    }));
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await fetchPortal<{ records_saved: number }>(
        `coe/examinations/${examId}/attendance`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ records: attendanceRecords }),
        },
      );
      setMessage(`${saved.records_saved} examination attendance records saved.`);
      await chooseExam(examId);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save exam attendance.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Examination attendance" description="Only students registered for the selected examination are listed.">
      <div className="mb-4">
        <FormField label="Examination">
          <select
            value={examId}
            onChange={(event) => void chooseExam(event.target.value)}
            className={inputClass}
          >
            <option value="">Select examination</option>
            {exams.map((exam) => (
              <option key={text(exam.exam_id)} value={text(exam.exam_id)}>
                {text(exam.exam_name)} · {text(getValue(exam, "subject.subject_code"))}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {students.length ? (
          <div className="max-h-80 space-y-2 overflow-auto">
            {students.map((student) => (
              <div key={text(student.student_id)} className="grid gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800 sm:grid-cols-[1fr_150px_1.2fr] sm:items-center">
                <span className="text-xs text-slate-700 dark:text-slate-200">
                  {text(student.register_number)} · {text(student.full_name)}
                </span>
                <select
                  name={`attendance-${text(student.student_id)}`}
                  defaultValue={text(student.attendance_status, "PRESENT")}
                  className={inputClass}
                >
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                  <option value="MALPRACTICE">Malpractice</option>
                  <option value="EXCUSED">Excused</option>
                </select>
                <input
                  name={`remarks-${text(student.student_id)}`}
                  maxLength={250}
                  defaultValue={text(student.attendance_remarks, "")}
                  placeholder="Optional remarks"
                  className={inputClass}
                />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState text={examId ? "No registered students are assigned to this examination." : "Select an examination to load registered students."} />
        )}
        <Message text={message} />
        <Message text={error} isError />
        <SubmitButton busy={busy} label="Save exam attendance" />
      </form>
    </Panel>
  );
}

function CoeResultsManager({
  exams,
  onComplete,
}: {
  exams: RecordValue[];
  onComplete: () => void;
}) {
  const [examId, setExamId] = useState("");
  const [students, setStudents] = useState<RecordValue[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function chooseExam(id: string) {
    setExamId(id);
    setStudents([]);
    setError("");
    if (!id) return;
    try {
      const data = await fetchPortal<unknown>(`coe/examinations/${id}/students`);
      setStudents(records(data));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load registered students.");
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const results = students.flatMap((student) => {
      const marks = data.get(`mark-${text(student.student_id)}`);
      if (marks === null || String(marks).trim() === "") return [];
      return [{
        student_id: Number(student.student_id),
        marks_obtained: Number(marks),
        grade: data.get(`grade-${text(student.student_id)}`),
      }];
    });
    if (!results.length) {
      setError("Enter marks for at least one registered student.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fetchPortal("coe/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exam_id: Number(examId), results }),
      });
      setMessage(`${results.length} results published.`);
      onComplete();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to publish results.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <Panel title="Publish or update results" description="Student identities come only from the registered-student list for the selected examination.">
        <div className="mb-4">
          <FormField label="Examination"><select value={examId} onChange={(event) => void chooseExam(event.target.value)} className={inputClass}><option value="">Select examination</option>{exams.map((exam) => <option key={text(exam.exam_id)} value={text(exam.exam_id)}>{text(exam.exam_name)} · {text(getValue(exam, "subject.subject_code"))}</option>)}</select></FormField>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {students.length ? <div className="max-h-80 space-y-2 overflow-auto">
            {students.map((student) => (
              <div key={text(student.student_id)} className="grid grid-cols-[1fr_100px_90px] items-center gap-2 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800">
                <span className="truncate">{text(student.register_number)} · {text(student.full_name)}</span>
                <input name={`mark-${text(student.student_id)}`} type="number" min="0" max="100" step="0.01" defaultValue={text(student.marks_obtained, "")} placeholder="Marks" className={inputClass} />
                <input name={`grade-${text(student.student_id)}`} maxLength={5} defaultValue={text(student.grade, "")} placeholder="Grade" className={inputClass} />
              </div>
            ))}
          </div> : <EmptyState text={examId ? "No registered students for this examination." : "Select an examination to load its registered students."} />}
          <Message text={message} /><Message text={error} isError />
          <SubmitButton busy={busy} label="Publish results" />
        </form>
      </Panel>
    </div>
  );
}

export default function RoleDashboard({
  portal,
  session,
  onLogout,
}: {
  portal: Portal;
  session: AuthSnapshot;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const activeSection = pathname.split("/").filter(Boolean).at(-1) ?? "overview";
  const allSections =
    portal === "parent" ? parentSections : portal === "faculty" ? facultySections : coeSections;
  const section = allSections.some((value) => value === activeSection) ? activeSection : "overview";
  const title = labels[section] ?? "Overview";
  const [data, setData] = useState<Record<string, unknown>>({});
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [childId, setChildId] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const key = `${portal}:${section}:${portal === "parent" ? childId : ""}:${refresh}`;
  const loading = loadedKey !== key;
  const children = records(data["parent/children"]);
  const child = children.find((item) => text(item.student_id) === childId);

  useEffect(() => {
    let active = true;
    const routes = portal === "parent"
      ? ["parent/children", "parent/profile"]
      : (dataPlans[portal][section] ?? []).map((route) => `${portal}/${route}`);
    const childRoutes = portal === "parent" && childId
      ? formatRoutePath(portal, section, childId)
      : [];
    const allRoutes = [...routes, ...childRoutes];
    const loaded: Record<string, unknown> = {};
    const failures: string[] = [];
    void Promise.all(allRoutes.map(async (route) => {
      try {
        const value = await fetchPortal<unknown>(makePortalPath(portal, route));
        loaded[route] = value;
        if (route === "parent/children") {
          const first = records(value)[0];
          if (!childId && first) setChildId(text(first.student_id, ""));
        }
      } catch (loadError) {
        failures.push(loadError instanceof Error ? loadError.message : `Unable to load ${route}.`);
      }
    })).then(() => {
      if (active) {
        setData(loaded);
        setError(failures[0] ?? "");
        setLoadedKey(key);
      }
    });
    return () => { active = false; };
  }, [childId, key, portal, section]);

  const portalChildrenPath = portal === "parent" && childId ? `parent/child/${childId}/` : "";
  const childModule = parentChildModules[section]?.[0];
  const childData = childModule ? data[`${portalChildrenPath}${childModule}`] : undefined;
  const moduleData = (endpoint: string) =>
    portal === "parent" ? childData : data[`${portal}/${endpoint}`];
  const pagePath = (id: string) => sectionPath(portal, id);
  const requestRefresh = () => setRefresh((current) => current + 1);

  async function logout() {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  }

  const parentChildrenLabel = text(getValue(child ?? {}, "user.full_name"), "No linked student selected");
  const subjects = records(data["faculty/subjects"]);
  const students = records(data["faculty/students"]);
  const requests = records(data["faculty/requests"] ?? data["coe/approvals"]);
  const exams = records(data["coe/examinations"]);
  const coeResults = records(data["coe/results"]);
  const subjectsForCoe = records(data["coe/subjects"]);

  let content: ReactNode;
  if (loading) {
    content = <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />)}<div className="col-span-full h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" /></div>;
  } else if (portal === "parent" && section === "overview") {
    const rawPerformance = moduleData("performance");
    const performance = isRecord(rawPerformance) ? rawPerformance : {};
    const att = isRecord(performance.attendance) ? performance.attendance : {};
    content = (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric title="Attendance" value={text(att.attendance_percent, "—") + (att.attendance_percent !== null && att.attendance_percent !== undefined ? "%" : "")} note={`${text(att.sessions_attended, "0")} of ${text(att.sessions_recorded, "0")} recorded`} icon={Activity} color="bg-emerald-50 text-emerald-700" />
          <Metric title="Internal average" value={text(performance.internal_average_percent, "—") + (performance.internal_average_percent !== null && performance.internal_average_percent !== undefined ? "%" : "")} note="Calculated from recorded assessments" icon={Award} color="bg-amber-50 text-amber-700" />
          <Metric title="Semester average" value={text(performance.semester_average_percent, "—") + (performance.semester_average_percent !== null && performance.semester_average_percent !== undefined ? "%" : "")} note="Percentage average; not SGPA/CGPA" icon={GraduationCap} color="bg-indigo-50 text-indigo-700" />
          <Metric title="Examination results" value={text(performance.examination_results, "0")} note={`${text(performance.passed_examinations, "0")} passed records`} icon={FileCheck2} color="bg-sky-50 text-sky-700" />
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title="Upcoming examination updates"><RecordTable items={records(data[`parent/child/${childId}/examinations`])} columns={[{ key: "exam_date", label: "Date" }, { key: "exam_name", label: "Examination" }, { key: "subject.subject_code", label: "Subject" }, { key: "start_time", label: "Time" }, { key: "venue", label: "Venue" }]} search={search} /></Panel>
          <Panel title="Recent student requests"><RequestHistory items={records(data[`parent/child/${childId}/requests`]).slice(0, 4)} /></Panel>
        </div>
      </div>
    );
  } else if (portal === "parent" && section === "attendance-monitoring") {
    content = <Panel title="Student attendance" description="Attendance data is scoped server-side to the selected linked student."><RecordTable items={records(childData)} columns={[{ key: "date", label: "Date" }, { key: "subject.subject_code", label: "Subject" }, { key: "topic", label: "Topic" }, { key: "hour_number", label: "Hour" }, { key: "status", label: "Status" }]} search={search} filterKey="status" filterLabel="All statuses" /></Panel>;
  } else if (portal === "parent" && section === "internal-marks") {
    content = <Panel title="Internal marks"><RecordTable items={records(childData)} columns={[{ key: "subject.subject_code", label: "Subject" }, { key: "assessment_name", label: "Assessment" }, { key: "assessment_type", label: "Type" }, { key: "marks_obtained", label: "Score" }, { key: "maximum_marks", label: "Out of" }, { key: "assessment_date", label: "Date" }]} search={search} /></Panel>;
  } else if (portal === "parent" && section === "semester-results") {
    content = <div className="space-y-5"><Panel title="Examination results"><RecordTable items={records(data[`parent/child/${childId}/results`])} columns={[{ key: "exam_name", label: "Examination" }, { key: "subject.subject_code", label: "Subject" }, { key: "marks_obtained", label: "Marks" }, { key: "grade", label: "Grade" }, { key: "result_status", label: "Status" }]} search={search} /></Panel><Panel title="Semester marks"><RecordTable items={records(childData)} columns={[{ key: "semester", label: "Semester" }, { key: "academic_year", label: "Academic year" }, { key: "subject.subject_code", label: "Subject" }, { key: "marks_obtained", label: "Marks" }, { key: "maximum_marks", label: "Out of" }, { key: "grade", label: "Grade" }]} search={search} /></Panel></div>;
  } else if (portal === "parent" && section === "sgpa-cgpa") {
    content = <UnsupportedPanel section={section} />;
  } else if (portal === "parent" && section === "arrears") {
    content = <Panel title="Recorded arrears" description="Only backend statuses FAIL, FAILED or ARREAR are included."><RecordTable items={records(childData)} columns={[{ key: "exam_name", label: "Examination" }, { key: "subject.subject_code", label: "Subject" }, { key: "grade", label: "Grade" }, { key: "result_status", label: "Status" }]} search={search} /></Panel>;
  } else if (portal === "parent" && section === "timetable") {
    content = <Panel title="Student timetable"><RecordTable items={records(childData)} columns={[{ key: "day_of_week", label: "Day index" }, { key: "start_time", label: "Starts" }, { key: "end_time", label: "Ends" }, { key: "subject.subject_code", label: "Subject" }, { key: "faculty", label: "Faculty" }, { key: "room", label: "Room" }]} search={search} /></Panel>;
  } else if (portal === "parent" && section === "examination-updates") {
    content = <Panel title="Examination updates" description="Schedule entries for the selected linked student's registered subjects."><RecordTable items={records(childData)} columns={[{ key: "exam_date", label: "Date" }, { key: "exam_name", label: "Examination" }, { key: "exam_type", label: "Type" }, { key: "subject.subject_code", label: "Subject" }, { key: "start_time", label: "Time" }, { key: "venue", label: "Venue" }]} search={search} /></Panel>;
  } else if (portal === "parent" && section === "request-tracking") {
    content = <Panel title="Student request history"><RequestHistory items={records(childData)} /></Panel>;
  } else if (portal === "parent" && section === "notifications") {
    content = <Panel title="Student notifications"><RecordTable items={records(childData)} columns={[{ key: "title", label: "Notification" }, { key: "message", label: "Message" }, { key: "is_read", label: "Read" }, { key: "created_at", label: "Date" }]} search={search} /></Panel>;
  } else if (portal === "parent" && section === "academic-reports") {
    const p = isRecord(childData) ? childData : {};
    const att = isRecord(p.attendance) ? p.attendance : {};
    content = <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Attendance" value={text(att.attendance_percent, "—") + (att.attendance_percent != null ? "%" : "")} note="Attendance records on file" icon={Activity} color="bg-emerald-50 text-emerald-700" /><Metric title="Internal average" value={text(p.internal_average_percent, "—") + (p.internal_average_percent != null ? "%" : "")} note="Assessment percentage average" icon={Award} color="bg-amber-50 text-amber-700" /><Metric title="Semester average" value={text(p.semester_average_percent, "—") + (p.semester_average_percent != null ? "%" : "")} note="Marks percentage average" icon={GraduationCap} color="bg-indigo-50 text-indigo-700" /><Metric title="Results" value={text(p.examination_results, "0")} note={`${text(p.passed_examinations, "0")} passed`} icon={FileCheck2} color="bg-sky-50 text-sky-700" /></div>;
  } else if (portal === "faculty" && section === "overview") {
    const profile = isRecord(data["faculty/profile"]) ? data["faculty/profile"] : {};
    content = <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Allocated subjects" value={String(subjects.length)} note="Current faculty allocations" icon={BookOpen} color="bg-indigo-50 text-indigo-700" /><Metric title="Students" value={String(students.length)} note="Students enrolled in your allocated subjects" icon={Users} color="bg-sky-50 text-sky-700" /><Metric title="Pending FA requests" value={String(requests.length)} note="Requests awaiting faculty review" icon={ClipboardCheck} color="bg-amber-50 text-amber-700" /><Metric title="Availability" value={text(profile.availability_status, "UNKNOWN")} note="Faculty profile status" icon={Activity} color="bg-emerald-50 text-emerald-700" /></div><div className="grid gap-5 xl:grid-cols-2"><Panel title="Allocated subjects"><RecordTable items={subjects} columns={[{ key: "subject_code", label: "Code" }, { key: "subject_name", label: "Subject" }, { key: "semester", label: "Semester" }, { key: "academic_year", label: "Year" }]} search={search} /></Panel><Panel title="Pending student requests"><RequestHistory items={requests.slice(0, 3)} /></Panel></div></div>;
  } else if (portal === "faculty" && section === "my-students") {
    content = <Panel title="My students" description="Students are limited to your allocated subjects."><RecordTable items={students} columns={[{ key: "register_number", label: "Register no." }, { key: "full_name", label: "Student" }, { key: "subject.subject_code", label: "Subject" }, { key: "subject.subject_name", label: "Subject name" }, { key: "semester", label: "Semester" }]} search={search} filterKey="subject.subject_code" filterLabel="All subjects" /></Panel>;
  } else if (portal === "faculty" && section === "attendance-management") {
    content = <FacultyAttendanceForm subjects={subjects} students={students} onComplete={requestRefresh} />;
  } else if (portal === "faculty" && section === "internal-marks-management") {
    content = <FacultyMarksManager subjects={subjects} students={students} assessments={records(data["faculty/assessments"])} onComplete={requestRefresh} />;
  } else if (portal === "faculty" && section === "subject-management") {
    content = <Panel title="Allocated subjects"><RecordTable items={subjects} columns={[{ key: "subject_code", label: "Code" }, { key: "subject_name", label: "Subject" }, { key: "semester", label: "Semester" }, { key: "credits", label: "Credits" }, { key: "academic_year", label: "Academic year" }]} search={search} /></Panel>;
  } else if (portal === "faculty" && ["student-requests", "approvals", "academic-permissions"].includes(section)) {
    content = <Panel title={section === "academic-permissions" ? "Academic permission requests" : "Requests awaiting FA review"} description="Decisions and remarks are timestamped in the existing approval history."><ReviewQueue items={requests} portal="faculty" onComplete={requestRefresh} /></Panel>;
  } else if (portal === "faculty" && section === "faculty-availability") {
    const profile = isRecord(data["faculty/profile"]) ? data["faculty/profile"] : {};
    content = <AvailabilityManager current={text(profile.availability_status, "UNKNOWN")} onComplete={requestRefresh} />;
  } else if (portal === "faculty" && section === "faculty-locator") {
    const profile = isRecord(data["faculty/profile"]) ? data["faculty/profile"] : {};
    content = <Panel title="Your faculty locator information"><div className="grid gap-3 sm:grid-cols-2">{[["Name", getValue(profile, "user.full_name")], ["Role", profile.faculty_role], ["Department", getValue(profile, "department.department_name")], ["Availability", profile.availability_status], ["Block", getValue(profile, "office.block")], ["Floor", getValue(profile, "office.floor")], ["Room", getValue(profile, "office.room")], ["Cabin", getValue(profile, "office.cabin")]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-[10px] uppercase tracking-wide text-slate-400">{String(label)}</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">{text(value)}</p></div>)}</div><p className="mt-4 text-xs text-slate-400">Office details are read-only; the current API has no faculty profile editing route.</p></Panel>;
  } else if (portal === "faculty" && section === "helpdesk") {
    content = <Panel title="Student helpdesk queries"><FacultyQueries items={records(data["faculty/queries"])} onComplete={requestRefresh} /></Panel>;
  } else if (portal === "faculty" && section === "reports") {
    content = <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Allocated subjects" value={String(subjects.length)} note="Faculty subject allocations" icon={BookOpen} color="bg-indigo-50 text-indigo-700" /><Metric title="Enrolled students" value={String(students.length)} note="Subject registration records" icon={Users} color="bg-sky-50 text-sky-700" /><Metric title="Pending requests" value={String(requests.length)} note="FA-stage pending requests" icon={ClipboardCheck} color="bg-amber-50 text-amber-700" /><Metric title="Helpdesk queries" value={String(records(data["faculty/queries"]).length)} note="Assigned student queries" icon={Bell} color="bg-emerald-50 text-emerald-700" /></div>;
  } else if (portal === "coe" && section === "overview") {
    const stats = isRecord(data["coe/dashboard"]) ? data["coe/dashboard"] : {};
    content = <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Examinations" value={text(stats.examinations, "0")} note="Examination records" icon={CalendarDays} color="bg-indigo-50 text-indigo-700" /><Metric title="Published results" value={text(stats.published_results, "0")} note="Exam result rows" icon={Award} color="bg-sky-50 text-sky-700" /><Metric title="Pending approvals" value={text(stats.pending_approvals, "0")} note="COE-stage requests" icon={ClipboardCheck} color="bg-amber-50 text-amber-700" /><Metric title="Faculty" value={text(stats.faculty_count, "0")} note="Faculty profiles" icon={Users} color="bg-emerald-50 text-emerald-700" /></div><div className="grid gap-5 xl:grid-cols-2"><Panel title="Examination schedule"><RecordTable items={exams.slice(0, 5)} columns={[{ key: "exam_date", label: "Date" }, { key: "exam_name", label: "Examination" }, { key: "subject.subject_code", label: "Subject" }, { key: "venue", label: "Venue" }]} search={search} /></Panel><Panel title="Requests pending final review"><ReviewQueue items={records(data["coe/approvals"]).slice(0, 3)} portal="coe" onComplete={requestRefresh} /></Panel></div></div>;
  } else if (portal === "coe" && ["examination-management", "examination-schedules"].includes(section)) {
    content = section === "examination-management"
      ? <div className="space-y-5"><CoeExamManager exams={exams} subjects={subjectsForCoe} onComplete={requestRefresh} /><CoeAttendanceManager exams={exams} /></div>
      : <Panel title="Examination schedule"><RecordTable items={exams} columns={[{ key: "exam_date", label: "Date" }, { key: "exam_name", label: "Examination" }, { key: "exam_type", label: "Type" }, { key: "semester", label: "Semester" }, { key: "subject.subject_code", label: "Subject" }, { key: "start_time", label: "Starts" }, { key: "end_time", label: "Ends" }, { key: "venue", label: "Venue" }]} search={search} filterKey="exam_type" filterLabel="All types" /></Panel>;
  } else if (portal === "coe" && section === "results-management") {
    content = <div className="space-y-5"><Panel title="Current results"><RecordTable items={coeResults} columns={[{ key: "exam_name", label: "Examination" }, { key: "subject.subject_code", label: "Subject" }, { key: "marks_obtained", label: "Marks" }, { key: "grade", label: "Grade" }, { key: "result_status", label: "Status" }]} search={search} /></Panel><CoeResultsManager exams={exams} onComplete={requestRefresh} /></div>;
  } else if (portal === "coe" && section === "arrear-management") {
    const arrears = coeResults.filter((item) => ["FAIL", "FAILED", "ARREAR"].includes(text(item.result_status, "").toUpperCase()));
    content = <Panel title="Reported arrears" description="Only explicit backend result statuses are counted."><RecordTable items={arrears} columns={[{ key: "exam_name", label: "Examination" }, { key: "subject.subject_code", label: "Subject" }, { key: "marks_obtained", label: "Marks" }, { key: "grade", label: "Grade" }, { key: "result_status", label: "Status" }]} search={search} /></Panel>;
  } else if (portal === "coe" && ["academic-permissions", "approvals"].includes(section)) {
    content = <Panel title="Pending COE-stage approvals" description="Approval/rejection is recorded with remarks and a decision timestamp."><ReviewQueue items={requests} portal="coe" onComplete={requestRefresh} /></Panel>;
  } else if (portal === "coe" && section === "reports") {
    const stats = isRecord(data["coe/dashboard"]) ? data["coe/dashboard"] : {};
    const activity = records(data["coe/faculty-activity"]);
    content = <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Examinations" value={text(stats.examinations, "0")} note="Scheduled records" icon={CalendarDays} color="bg-indigo-50 text-indigo-700" /><Metric title="Results" value={text(stats.published_results, "0")} note="Published result records" icon={Award} color="bg-sky-50 text-sky-700" /><Metric title="COE approvals" value={text(stats.pending_approvals, "0")} note="Awaiting review" icon={Shield} color="bg-amber-50 text-amber-700" /><Metric title="Attendance sessions" value={text(stats.attendance_sessions, "0")} note="Campus records" icon={Activity} color="bg-emerald-50 text-emerald-700" /></div><Panel title="Faculty activity"><RecordTable items={activity} columns={[{ key: "full_name", label: "Faculty" }, { key: "attendance_sessions_recorded", label: "Attendance sessions" }, { key: "student_marks_entered", label: "Marks entered" }]} search={search} /></Panel></div>;
  } else if (portal === "coe" && section === "audit-logs") {
    content = <Panel title="Approval audit history" description="Most recent recorded approval decisions (up to 500)."><RecordTable items={records(data["coe/audit-logs"])} columns={[{ key: "decided_at", label: "Time" }, { key: "request_id", label: "Request" }, { key: "register_number", label: "Student" }, { key: "request_type", label: "Type" }, { key: "stage", label: "Stage" }, { key: "decision", label: "Decision" }, { key: "reviewer", label: "Reviewer" }, { key: "comments", label: "Remarks" }]} search={search} filterKey="decision" filterLabel="All decisions" /></Panel>;
  } else {
    content = <UnsupportedPanel section={section} />;
  }

  const currentItems = portal === "parent"
    ? parentSections
    : portal === "faculty"
      ? facultySections
      : coeSections;
  const student = portal === "parent";
  const headerProfile = portal === "faculty" && isRecord(data["faculty/profile"])
    ? data["faculty/profile"]
    : {};

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-[#f5f7fb] text-slate-900 dark:bg-[#0b1020] dark:text-slate-100">
        <div className="flex min-h-screen">
          {menuOpen && <button aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-black/40 lg:hidden" />}
          <aside className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-[#11182a] text-slate-300 transition-transform lg:static lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
            <div className="flex h-[76px] items-center justify-between border-b border-white/[0.07] px-5">
              <Link href={`/${portal}/dashboard`} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white"><GraduationCap size={19} /></span>
                <span><span className="block text-[13px] font-semibold tracking-wide text-white">SMART CAMPUS</span><span className="mt-0.5 block text-[9px] uppercase tracking-[0.16em] text-slate-500">{portal} portal</span></span>
              </Link>
              <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="lg:hidden"><X size={17} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5">
              <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500">Workspace</p>
              <nav className="space-y-1">
                {currentItems.map((item) => {
                  const Icon = iconBySection[item] ?? LayoutDashboard;
                  return <Link key={item} href={pagePath(item)} onClick={() => setMenuOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] transition ${section === item ? "bg-indigo-500/15 font-semibold text-indigo-200" : "text-slate-400 hover:bg-white/[0.04] hover:text-white"}`}><Icon size={15} />{labels[item] ?? item}</Link>;
                })}
              </nav>
            </div>
            <div className="border-t border-white/[0.07] p-3">
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-xs font-semibold text-white">{session.user.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-white">{session.user.full_name}</p><p className="truncate text-[10px] text-slate-500">{student ? parentChildrenLabel : session.user.login_id}</p></div>
                <button type="button" aria-label="Sign out" onClick={() => void logout()} disabled={loggingOut} className="rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white"><LogOut size={15} /></button>
              </div>
            </div>
          </aside>

          <main className="min-w-0 flex-1">
            <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0b1020]/90 sm:px-7 lg:px-9">
              <div className="flex min-w-0 items-center gap-3">
                <button type="button" aria-label="Open navigation" onClick={() => setMenuOpen(true)} className="rounded-xl border border-slate-200 p-2 text-slate-500 lg:hidden dark:border-slate-700"><Menu size={17} /></button>
                <div><p className="hidden text-[10px] text-slate-400 sm:block">{portal} portal / {title}</p><p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</p></div>
              </div>
              <div className="flex items-center gap-2">
                {student && children.length > 0 && <label className="hidden sm:block"><span className="sr-only">Linked student</span><select value={childId} onChange={(event) => setChildId(event.target.value)} className="max-w-48 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">{children.map((item) => <option key={text(item.student_id)} value={text(item.student_id)}>{text(getValue(item, "user.full_name"))} · {text(item.register_number)}</option>)}</select></label>}
                <label className="hidden h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 md:flex dark:border-slate-700 dark:bg-slate-900"><Search size={14} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search current records" placeholder="Search..." className="w-28 bg-transparent text-xs outline-none placeholder:text-slate-400 lg:w-36" /></label>
                <button type="button" aria-label="Toggle dark mode" onClick={() => setDarkMode((value) => !value)} className="rounded-xl border border-slate-200 p-2 text-slate-500 dark:border-slate-700">{darkMode ? <Sun size={16} /> : <Moon size={16} />}</button>
                <button type="button" aria-label="Refresh records" onClick={requestRefresh} className="rounded-xl border border-slate-200 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700">Refresh</button>
              </div>
            </header>
            <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
              {student && children.length > 0 && <label className="mb-4 block sm:hidden"><span className="mb-1 block text-[10px] text-slate-400">Linked student</span><select value={childId} onChange={(event) => setChildId(event.target.value)} className={inputClass}>{children.map((item) => <option key={text(item.student_id)} value={text(item.student_id)}>{text(getValue(item, "user.full_name"))} · {text(item.register_number)}</option>)}</select></label>}
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">{portal} workspace</p><h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{title}</h1><p className="mt-1 text-xs text-slate-500">{student ? `Monitoring ${parentChildrenLabel} · linked accounts only` : portal === "faculty" ? text(headerProfile.faculty_role, session.faculty_role ?? "Faculty") : "Examination office workspace"}</p></div><p className="hidden text-[11px] text-slate-400 sm:block">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}</p></div>
              {error && !loading && <div role="alert" className="mb-5 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><AlertCircle size={16} /><span className="flex-1">{error}</span><button type="button" onClick={requestRefresh} className="font-semibold underline">Retry</button></div>}
              <AnimatePresence mode="wait"><motion.div key={section} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>{student && children.length === 0 && !loading ? <EmptyState text="No linked student is available for this parent account. Ask campus administration to provision the parent-student link." /> : content}</motion.div></AnimatePresence>
              <footer className="mt-10 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-4 text-[10px] text-slate-400 dark:border-slate-800"><span>Smart Campus · {portal} services</span><span>Role and record access are enforced by Flask</span></footer>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function RequestHistory({ items }: { items: RecordValue[] }) {
  return items.length ? <div className="space-y-3">{items.map((item) => (
    <article key={text(item.request_id)} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
      <div className="flex flex-wrap justify-between gap-2"><p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{text(item.subject, text(item.request_type))}</p><Status status={text(item.request_status, text(item.status, "PENDING"))} /></div>
      <p className="mt-1 text-[10px] text-slate-400">#{text(item.request_id)} · {text(item.request_type)} · {displayDate(item.created_at)}</p>
      {typeof item.description === "string" && <p className="mt-2 text-xs leading-5 text-slate-500">{item.description}</p>}
      {records(item.history).map((event, index) => <p key={index} className="mt-2 rounded-lg bg-slate-50 p-2 text-[10px] text-slate-500 dark:bg-slate-800">{text(event.stage)} · {text(event.decision)} · {displayDate(event.decided_at)}{event.comments ? ` · ${text(event.comments)}` : ""}</p>)}
      {records(item.history).length === 0 && <p className="mt-2 text-[10px] text-slate-400">Current review stage: {text(item.current_stage)}</p>}
    </article>
  ))}</div> : <EmptyState text="No requests are available for this student." />;
}

function Status({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const color = normalized.includes("APPROVED") || normalized.includes("ANSWERED") || normalized === "PASS"
    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
    : normalized.includes("REJECT") || normalized.includes("FAIL")
      ? "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
      : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
  return <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${color}`}>{status}</span>;
}

function AvailabilityManager({ current, onComplete }: { current: string; onComplete: () => void }) {
  const [status, setStatus] = useState(current === "UNKNOWN" ? "AVAILABLE" : current);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fetchPortal("faculty/availability", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ availability_status: status }) });
      setMessage("Availability updated.");
      onComplete();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update availability.");
    } finally {
      setBusy(false);
    }
  }
  return <Panel title="Update availability" description="This status is used by the faculty locator."><form onSubmit={submit} className="max-w-xl space-y-4"><FormField label="Availability"><select value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass}><option value="AVAILABLE">Available</option><option value="BUSY">Busy</option><option value="UNAVAILABLE">Unavailable</option></select></FormField><Message text={message} /><Message text={error} isError /><SubmitButton busy={busy} label="Save availability" /></form></Panel>;
}

function FacultyQueries({ items, onComplete }: { items: RecordValue[]; onComplete: () => void }) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  async function reply(id: string) {
    setBusy(id);
    setError("");
    setMessage("");
    try {
      await fetchPortal(`faculty/queries/${id}/reply`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reply: replies[id] ?? "", status: "ANSWERED" }) });
      setMessage(`Query ${id} answered.`);
      onComplete();
    } catch (replyError) {
      setError(replyError instanceof Error ? replyError.message : "Unable to send reply.");
    } finally {
      setBusy("");
    }
  }
  return <div className="space-y-3"><Message text={message} /><Message text={error} isError />{items.length ? items.map((item) => {
    const id = text(item.query_id);
    return <article key={id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800"><div className="flex flex-wrap justify-between gap-2"><h3 className="text-xs font-semibold">{text(item.title)}</h3><Status status={text(item.status)} /></div><p className="mt-1 text-[10px] text-slate-400">{text(item.register_number)} · {displayDate(item.created_at)}</p><p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-500">{text(item.description)}</p>{typeof item.reply === "string" && <p className="mt-2 text-xs text-indigo-600">Current reply: {text(item.reply)}</p>}<textarea aria-label={`Reply to query ${id}`} value={replies[id] ?? ""} onChange={(event) => setReplies((current) => ({ ...current, [id]: event.target.value }))} maxLength={5000} rows={2} placeholder="Write a reply" className={`${inputClass} mt-3`} /><button type="button" disabled={busy === id} onClick={() => void reply(id)} className="mt-2 rounded-lg bg-indigo-600 px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50">{busy === id ? "Sending…" : "Send reply"}</button></article>;
  }) : <EmptyState text="There are no student helpdesk queries assigned to you." />}</div>;
}
