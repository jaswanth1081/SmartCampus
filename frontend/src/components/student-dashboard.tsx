"use client";

import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Clock3,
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
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { AuthSnapshot } from "@/lib/auth-contract";
import {
  isStudentSection,
  type StudentSection,
} from "@/lib/student-dashboard-sections";
type IconType = typeof LayoutDashboard;

interface NavigationItem {
  id: StudentSection;
  title: string;
  icon: IconType;
}

const navigationGroups: { title: string; items: NavigationItem[] }[] = [
  {
    title: "Workspace",
    items: [{ id: "overview", title: "Overview", icon: LayoutDashboard }],
  },
  {
    title: "Academics",
    items: [
      { id: "attendance", title: "My attendance", icon: Activity },
      {
        id: "subject-attendance",
        title: "Subject attendance",
        icon: ClipboardCheck,
      },
      { id: "subjects", title: "My subjects", icon: BookOpen },
      { id: "internal-marks", title: "Internal marks", icon: Award },
      { id: "semester-results", title: "Semester results", icon: FileCheck2 },
      { id: "sgpa-cgpa", title: "SGPA & CGPA", icon: GraduationCap },
      { id: "timetable", title: "Timetable", icon: CalendarDays },
      { id: "arrears", title: "Arrears", icon: AlertCircle },
      { id: "examinations", title: "Exam schedule", icon: Clock3 },
      { id: "hall-tickets", title: "Hall tickets", icon: FileText },
    ],
  },
  {
    title: "Student services",
    items: [
      { id: "requests", title: "Leave & OD requests", icon: FileCheck2 },
      { id: "permissions", title: "Academic permission", icon: Shield },
      {
        id: "request-tracking",
        title: "Request tracking",
        icon: ClipboardCheck,
      },
      { id: "question-papers", title: "Question papers", icon: BookOpen },
      {
        id: "hardware-submissions",
        title: "Hardware submissions",
        icon: ClipboardCheck,
      },
      { id: "faculty-locator", title: "Faculty locator", icon: MapPin },
      { id: "helpdesk", title: "Student helpdesk", icon: CircleHelp },
      { id: "notifications", title: "Notifications", icon: Bell },
      { id: "reports", title: "Academic reports", icon: FileText },
    ],
  },
];

interface Subject {
  subject_id: number;
  subject_code: string;
  subject_name: string;
  semester: number;
  credits: number | null;
  subject_type: string | null;
}

interface StudentProfile {
  student_id: number;
  register_number: string;
  user: { full_name: string } | null;
  department: { department_name: string; department_code: string } | null;
  batch_year: number | null;
  section: string | null;
  semester: number | null;
  faculty_advisor: string | null;
}

interface AttendanceRecord {
  attendance_id: number;
  session_id: number;
  subject: Subject;
  date: string;
  hour_number: number | null;
  topic: string | null;
  status: string;
}

interface InternalMark {
  mark_id: number;
  assessment_id: number;
  assessment_name: string;
  assessment_type: string | null;
  subject: Subject;
  marks_obtained: number;
  maximum_marks: number;
  assessment_date: string | null;
  remarks: string | null;
}

interface SemesterMark {
  semester_mark_id: number;
  subject: Subject;
  semester: number;
  academic_year: string;
  marks_obtained: number;
  maximum_marks: number;
  grade: string | null;
}

interface ExamResult {
  result_id: number;
  exam_id: number | null;
  exam_name: string | null;
  subject: Subject | null;
  marks_obtained: number | null;
  grade: string | null;
  result_status: string | null;
}

interface FacultyDirectoryItem {
  full_name: string;
  faculty_role: string;
  department: { department_name: string; department_code: string } | null;
  availability_status: string | null;
  office: {
    block: string | null;
    floor: string | null;
    room: string | null;
    cabin: string | null;
  };
}

interface ExamScheduleItem {
  exam_id: number;
  exam_name: string;
  exam_type: string | null;
  semester: number | null;
  subject: Subject;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  venue: string | null;
}

interface TimetableItem {
  timetable_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room: string | null;
  subject: Subject | null;
  faculty: string | null;
}

interface StudentNotification {
  notification_id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface ApprovalHistory {
  stage: string;
  decision: string;
  comments: string | null;
  decided_at: string | null;
  reviewer: string | null;
}

interface AcademicRequest {
  request_id: number;
  request_type: string;
  subject: string | null;
  description: string;
  current_stage: string;
  request_status: string;
  created_at: string;
  history: ApprovalHistory[];
}

interface StudentQuery {
  query_id: number;
  title: string;
  description: string;
  subject_id: number | null;
  reply: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface StudentData {
  profile: StudentProfile;
  attendance: AttendanceRecord[];
  subjects: Subject[];
  marks: InternalMark[];
  semesterMarks: SemesterMark[];
  results: ExamResult[];
  arrears: ExamResult[];
  facultyDirectory: FacultyDirectoryItem[];
  examinations: ExamScheduleItem[];
  timetable: TimetableItem[];
  notifications: StudentNotification[];
  requests: AcademicRequest[];
  queries: StudentQuery[];
}

type DataKey = keyof StudentData;
type TableValue = string | number;
type TableRow = Record<string, TableValue>;

function assignStudentData<K extends DataKey>(
  target: Partial<StudentData>,
  key: K,
  value: StudentData[K],
) {
  target[key] = value;
}

const dataEndpoints: Record<DataKey, string> = {
  profile: "profile",
  attendance: "attendance",
  subjects: "subjects",
  marks: "marks",
  semesterMarks: "semester-marks",
  results: "results",
  arrears: "arrears",
  facultyDirectory: "faculty-directory",
  examinations: "examinations",
  timetable: "timetable",
  notifications: "notifications",
  requests: "academic-requests",
  queries: "queries",
};

const requiredData: Record<StudentSection, DataKey[]> = {
  overview: [
    "profile",
    "attendance",
    "subjects",
    "marks",
    "results",
    "semesterMarks",
    "examinations",
    "notifications",
  ],
  attendance: ["attendance"],
  "subject-attendance": ["attendance", "subjects"],
  subjects: ["subjects"],
  "internal-marks": ["marks"],
  "semester-results": ["results", "semesterMarks"],
  "sgpa-cgpa": ["semesterMarks"],
  timetable: ["timetable"],
  arrears: ["arrears"],
  examinations: ["examinations"],
  "hall-tickets": [],
  requests: ["requests"],
  permissions: ["requests"],
  "request-tracking": ["requests"],
  "question-papers": [],
  "hardware-submissions": [],
  "faculty-locator": ["facultyDirectory"],
  helpdesk: ["queries", "subjects"],
  notifications: ["notifications"],
  reports: ["attendance", "marks", "results", "semesterMarks"],
};

const pageCopy: Record<StudentSection, { title: string; description: string }> = {
  overview: {
    title: "Your campus, at a glance",
    description: "A clear view of your academic progress and what is next.",
  },
  attendance: {
    title: "My attendance",
    description: "Review recorded attendance sessions from your enrolled subjects.",
  },
  "subject-attendance": {
    title: "Subject-wise attendance",
    description: "Compare attendance coverage across your registered subjects.",
  },
  subjects: {
    title: "My subjects",
    description: "Your current subject registrations and course details.",
  },
  "internal-marks": {
    title: "Internal marks",
    description: "Assessment scores recorded by your faculty.",
  },
  "semester-results": {
    title: "Semester results",
    description: "Published examination results and semester marks.",
  },
  "sgpa-cgpa": {
    title: "SGPA & CGPA",
    description: "Grade-point results are shown only when the academic policy provides them.",
  },
  timetable: {
    title: "Timetable",
    description: "Your assigned class schedule, rooms and faculty.",
  },
  arrears: {
    title: "Arrears",
    description: "Examination records carrying a backend-reported arrear status.",
  },
  examinations: {
    title: "Examination schedule",
    description: "Upcoming examinations for your registered subjects.",
  },
  "hall-tickets": {
    title: "Hall tickets",
    description: "Hall-ticket availability and downloads.",
  },
  requests: {
    title: "Leave, medical & OD requests",
    description: "Submit a request for review. Submission never approves a request.",
  },
  permissions: {
    title: "Academic permission",
    description: "Request academic permission and follow the existing review route.",
  },
  "request-tracking": {
    title: "Request tracking",
    description: "Follow request status, reviewers, remarks and decision timestamps.",
  },
  "question-papers": {
    title: "Previous question papers",
    description: "Browse approved papers when the campus repository is connected.",
  },
  "hardware-submissions": {
    title: "Hardware submissions",
    description: "Track hardware submissions and faculty review decisions.",
  },
  "faculty-locator": {
    title: "Faculty locator",
    description: "Find faculty availability and office locations.",
  },
  helpdesk: {
    title: "Student helpdesk",
    description: "Send an academic query to the faculty assigned to your subject.",
  },
  notifications: {
    title: "Notifications",
    description: "Academic updates addressed to your authenticated account.",
  },
  reports: {
    title: "Academic reports",
    description: "A summary built from your recorded attendance, marks and results.",
  },
};

const unsupportedModules: Partial<Record<StudentSection, string>> = {
  "sgpa-cgpa":
    "The backend stores subject grades and marks, but does not define a grade-point conversion policy or publish SGPA/CGPA values. No GPA is inferred here.",
  "hall-tickets":
    "There is no hall-ticket model or student API in the current Flask service. No ticket is available to display or download.",
  "question-papers":
    "There is no question-paper repository or student API in the current backend.",
  "hardware-submissions":
    "There is no hardware-submission model, upload endpoint or review API in the current backend.",
  "faculty-locator":
    "Faculty office details exist in faculty profiles, but the backend has no student-authorized faculty directory or availability endpoint.",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date);
}

function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  return value.slice(0, 5);
}

function percentage(numerator: number, denominator: number) {
  return denominator ? Math.round((numerator / denominator) * 100) : null;
}

function attendancePercent(records: AttendanceRecord[]) {
  const attended = records.filter((record) =>
    ["PRESENT", "LATE"].includes(record.status.toUpperCase()),
  ).length;
  return percentage(attended, records.length);
}

async function fetchStudentData<T>(endpoint: string): Promise<T> {
  const response = await fetch(`/api/student/${endpoint}`, {
    cache: "no-store",
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The student service returned an invalid response.");
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("status" in payload) ||
    payload.status !== "success" ||
    !("data" in payload)
  ) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : "Unable to load this student module.";
    throw new Error(message);
  }
  if (!response.ok) {
    throw new Error("Unable to load this student module.");
  }
  return payload.data as T;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function makeSubjectAttendanceRows(records: AttendanceRecord[]): TableRow[] {
  const grouped = new Map<number, { subject: Subject; sessions: AttendanceRecord[] }>();
  for (const record of records) {
    const current = grouped.get(record.subject.subject_id) ?? {
      subject: record.subject,
      sessions: [],
    };
    current.sessions.push(record);
    grouped.set(record.subject.subject_id, current);
  }
  return Array.from(grouped.values()).map(({ subject, sessions }) => {
    const attended = sessions.filter((record) =>
      ["PRESENT", "LATE"].includes(record.status.toUpperCase()),
    ).length;
    return {
      code: subject.subject_code,
      subject: subject.subject_name,
      attended: `${attended} / ${sessions.length}`,
      attendance: `${percentage(attended, sessions.length) ?? "—"}%`,
      semester: subject.semester,
    };
  });
}

function DataTable({
  rows,
  columns,
  search,
  filterKey,
  filterLabel = "All",
}: {
  rows: TableRow[];
  columns: { key: string; label: string }[];
  search: string;
  filterKey?: string;
  filterLabel?: string;
}) {
  const [filterValue, setFilterValue] = useState("all");
  const [page, setPage] = useState(0);
  const filterOptions = useMemo(() => {
    if (!filterKey) return [];
    return Array.from(new Set(rows.map((row) => String(row[filterKey] ?? ""))))
      .filter(Boolean)
      .sort();
  }, [filterKey, rows]);

  const visibleRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesSearch =
        !normalizedSearch ||
        Object.values(row).some((value) =>
          String(value).toLowerCase().includes(normalizedSearch),
        );
      const matchesFilter =
        !filterKey ||
        filterValue === "all" ||
        String(row[filterKey] ?? "") === filterValue;
      return matchesSearch && matchesFilter;
    });
  }, [filterKey, filterValue, rows, search]);
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const shownRows = visibleRows.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );

  return (
    <div>
      {filterKey && filterOptions.length > 0 && (
        <label className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-slate-500">
          Filter
          <span className="relative">
            <select
              value={filterValue}
              onChange={(event) => setFilterValue(event.target.value)}
              className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-8 text-xs text-slate-700 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">{filterLabel}</option>
              {filterOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
            />
          </span>
        </label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:border-slate-800">
              {columns.map((column) => (
                <th key={column.key} className="px-3 py-3 font-semibold">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shownRows.map((row, index) => (
              <tr
                key={`${String(row.id ?? row.code ?? row.subject ?? "row")}-${index}`}
                className="border-b border-slate-50 last:border-0 dark:border-slate-800/80"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="px-3 py-4 align-top text-slate-700 dark:text-slate-300"
                  >
                    {String(row[column.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
            {shownRows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-10 text-center text-sm text-slate-400"
                >
                  {rows.length ? "No records match this search." : "No records have been published."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400 dark:border-slate-800">
        <span>
          {visibleRows.length
            ? `${currentPage * pageSize + 1}–${Math.min(
                (currentPage + 1) * pageSize,
                visibleRows.length,
              )} of ${visibleRows.length}`
            : "0 records"}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous page"
            disabled={currentPage === 0}
            onClick={() => setPage((value) => Math.max(0, value - 1))}
            className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ChevronLeft size={15} />
          </button>
          <span>
            {currentPage + 1} / {pageCount}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={currentPage >= pageCount - 1}
            onClick={() =>
              setPage((value) => Math.min(pageCount - 1, value + 1))
            }
            className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.035)] dark:border-slate-800 dark:bg-slate-900/80 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-xs leading-5 text-slate-400">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function StatCard({
  label,
  value,
  footnote,
  icon: Icon,
  tint,
}: {
  label: string;
  value: string;
  footnote: string;
  icon: IconType;
  tint: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.035)] dark:border-slate-800 dark:bg-slate-900/80"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
        </div>
        <span className={`rounded-xl p-2.5 ${tint}`}>
          <Icon size={17} />
        </span>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">{footnote}</p>
    </motion.div>
  );
}

function RequestTimeline({ request }: { request: AcademicRequest }) {
  const steps = ["FA", "COE"];
  const completed = new Set(request.history.map((entry) => entry.stage));
  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center gap-2">
        {steps.map((stage, index) => (
          <div key={stage} className="flex flex-1 items-center gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full ${
                  completed.has(stage)
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                    : request.current_stage === stage
                      ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300"
                      : "bg-slate-100 text-slate-400 dark:bg-slate-800"
                }`}
              >
                {completed.has(stage) ? <CheckCircle2 size={15} /> : index + 1}
              </span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {stage === "FA" ? "Faculty advisor" : "COE"}
              </span>
            </div>
            {index === 0 && (
              <span className="mx-1 h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            )}
          </div>
        ))}
      </div>
      {request.history.map((event, index) => (
        <div
          key={`${event.stage}-${event.decided_at}-${index}`}
          className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"
        >
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {event.stage} · {event.decision}
            </span>
            <span className="text-slate-400">{formatDate(event.decided_at)}</span>
          </div>
          {event.reviewer && (
            <p className="mt-1 text-xs text-slate-500">{event.reviewer}</p>
          )}
          {event.comments && (
            <p className="mt-1 text-xs leading-5 text-slate-500">{event.comments}</p>
          )}
        </div>
      ))}
      <p className="text-[11px] text-slate-400">
        Current stage: {request.current_stage} · Submitted {formatDate(request.created_at)}
      </p>
    </div>
  );
}

export default function StudentDashboard({
  session,
  initialSection = "overview",
}: {
  session: AuthSnapshot;
  initialSection?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const pathSection = pathname.split("/").filter(Boolean).at(-1) ?? "overview";
  const section = isStudentSection(pathSection)
    ? pathSection
    : isStudentSection(initialSection)
      ? initialSection
      : "overview";
  const page = pageCopy[section];
  const [data, setData] = useState<Partial<StudentData>>({});
  const [loadedRequest, setLoadedRequest] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [globalSearch, setGlobalSearch] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const requestKey = `${section}:${refresh}`;
  const loading = loadedRequest !== requestKey;
  useEffect(() => {
    let active = true;
    const needs = requiredData[section];
    const failures: string[] = [];
    const loaded: Partial<StudentData> = {};
    void Promise.all(
      needs.map(async (key) => {
        try {
          const value = await fetchStudentData<StudentData[typeof key]>(
            dataEndpoints[key],
          );
          assignStudentData(loaded, key, value);
        } catch (loadError) {
          failures.push(
            loadError instanceof Error
              ? loadError.message
              : `Unable to load ${dataEndpoints[key]}.`,
          );
        }
      }),
    ).then(() => {
      if (active) {
        setData(loaded);
        setError(failures[0] ?? "");
        setLoadedRequest(requestKey);
      }
    });
    return () => {
      active = false;
    };
  }, [requestKey, section]);

  async function handleLogout() {
    setLoggingOut(true);
    setFormError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to complete sign out.");
      router.replace("/");
      router.refresh();
    } catch (logoutError) {
      setFormError(
        logoutError instanceof Error
          ? logoutError.message
          : "Unable to complete sign out.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleRequestSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true);
    setFormError("");
    setFormMessage("");
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/student/academic-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_type: formData.get("request_type"),
          subject: formData.get("subject"),
          description: formData.get("description"),
        }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Request submission failed.",
        );
      }
      form.reset();
      setFormMessage("Request submitted. It is pending faculty review.");
      setRefresh((current) => current + 1);
    } catch (submitError) {
      setFormError(
        submitError instanceof Error
          ? submitError.message
          : "Request submission failed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuerySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true);
    setFormError("");
    setFormMessage("");
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/student/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: Number(formData.get("subject_id")),
          title: formData.get("title"),
          description: formData.get("description"),
        }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Helpdesk request failed.",
        );
      }
      form.reset();
      setFormMessage("Your academic query has been sent to the assigned faculty.");
      setRefresh((current) => current + 1);
    } catch (submitError) {
      setFormError(
        submitError instanceof Error
          ? submitError.message
          : "Helpdesk request failed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const name = session.user.full_name;
  const attendanceRecords = data.attendance ?? [];
  const subjects = data.subjects ?? [];
  const marks = data.marks ?? [];
  const results = data.results ?? [];
  const arrears = data.arrears ?? [];
  const semesterMarks = data.semesterMarks ?? [];
  const notifications = data.notifications ?? [];
  const requests = data.requests ?? [];
  const queries = data.queries ?? [];
  const totalMarks = marks.reduce((sum, mark) => sum + mark.marks_obtained, 0);
  const maxMarks = marks.reduce((sum, mark) => sum + mark.maximum_marks, 0);
  const internalAverage =
    maxMarks > 0 ? Math.round((totalMarks / maxMarks) * 100) : null;
  const attendedCount = attendanceRecords.filter((record) =>
    ["PRESENT", "LATE"].includes(record.status.toUpperCase()),
  ).length;
  const attendanceValue = attendancePercent(attendanceRecords);
  const studentBase = "/student/dashboard";
  const linkFor = (id: StudentSection) =>
    id === "overview" ? studentBase : `${studentBase}/${id}`;

  const content = (() => {
    if (loading) {
      return (
        <div className="space-y-5" aria-label="Loading student dashboard">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
        </div>
      );
    }

    if (section === "overview") {
      const subjectRows = makeSubjectAttendanceRows(attendanceRecords);
      const upcoming = (data.examinations ?? []).slice(0, 4);
      return (
        <div className="space-y-5">
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#111b3b] via-[#172b59] to-[#263d76] p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-8"
          >
            <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.04]" />
            <div className="absolute -bottom-24 right-36 h-48 w-48 rounded-full bg-indigo-400/10 blur-3xl" />
            <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
              <div>
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5 text-[11px] font-medium text-indigo-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  Student workspace
                </div>
                <p className="text-sm text-indigo-200">Welcome back,</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {name.split(" ")[0]}.
                </h1>
                <p className="mt-3 max-w-lg text-sm leading-6 text-indigo-100/70">
                  Keep your momentum going. Your latest academic records and
                  upcoming dates are collected here.
                </p>
              </div>
              <div className="min-w-52 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-indigo-200/70">
                  Academic profile
                </p>
                <p className="mt-2 text-sm font-semibold">
                  {data.profile?.department?.department_code ?? "Student"}
                  {data.profile?.section ? ` · Section ${data.profile.section}` : ""}
                </p>
                <p className="mt-1 text-xs text-indigo-100/60">
                  {data.profile?.register_number ?? "Register number unavailable"}
                  {data.profile?.semester
                    ? ` · Semester ${data.profile.semester}`
                    : ""}
                </p>
              </div>
            </div>
          </motion.section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Attendance"
              value={attendanceValue === null ? "—" : `${attendanceValue}%`}
              footnote={`${attendedCount} attended of ${attendanceRecords.length} recorded`}
              icon={Activity}
              tint="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
            />
            <StatCard
              label="Registered subjects"
              value={String(subjects.length)}
              footnote="From your subject registrations"
              icon={BookOpen}
              tint="bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
            />
            <StatCard
              label="Internal average"
              value={internalAverage === null ? "—" : `${internalAverage}%`}
              footnote={`${marks.length} assessment records`}
              icon={Award}
              tint="bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
            />
            <StatCard
              label="Published results"
              value={String(results.length)}
              footnote="Examination result records"
              icon={GraduationCap}
              tint="bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300"
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
            <Panel
              title="Attendance by subject"
              description="Recorded sessions only; select the chart to see subject details."
              action={
                <Link
                  href={linkFor("subject-attendance")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-300"
                >
                  Details <ArrowUpRight size={14} />
                </Link>
              }
            >
              {subjectRows.length ? (
                <div className="space-y-4">
                  {subjectRows.slice(0, 5).map((row, index) => {
                    const value = Number(String(row.attendance).replace("%", ""));
                    return (
                      <Link
                        key={`${row.code}-${index}`}
                        href={linkFor("subject-attendance")}
                        className="group grid grid-cols-[minmax(100px,0.8fr)_2fr_48px] items-center gap-3 text-xs"
                      >
                        <span className="truncate font-medium text-slate-600 group-hover:text-indigo-600 dark:text-slate-300">
                          {row.code}
                        </span>
                        <span className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <motion.span
                            initial={{ width: 0 }}
                            animate={{ width: `${Number.isFinite(value) ? value : 0}%` }}
                            transition={{ duration: 0.7, delay: index * 0.06 }}
                            className={`block h-full rounded-full ${
                              value >= 75 ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                          />
                        </span>
                        <span className="text-right font-semibold text-slate-700 dark:text-slate-200">
                          {row.attendance}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <EmptyState text="Attendance will appear after sessions are recorded." />
              )}
            </Panel>

            <Panel
              title="Next examinations"
              description="Schedule entries for registered subjects."
              action={
                <Link
                  href={linkFor("examinations")}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-300"
                >
                  View schedule
                </Link>
              }
            >
              {upcoming.length ? (
                <div className="space-y-3">
                  {upcoming.map((exam) => (
                    <div
                      key={exam.exam_id}
                      className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
                    >
                      <div className="min-w-12 rounded-lg bg-white px-2 py-2 text-center dark:bg-slate-900">
                        <p className="text-[10px] font-semibold uppercase text-indigo-600 dark:text-indigo-300">
                          {exam.exam_date
                            ? new Date(exam.exam_date).toLocaleString("en", {
                                month: "short",
                              })
                            : "TBA"}
                        </p>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          {exam.exam_date
                            ? new Date(exam.exam_date).getDate()
                            : "—"}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {exam.exam_name}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-slate-500">
                          {exam.subject.subject_code} · {exam.subject.subject_name}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatTime(exam.start_time)}
                          {exam.venue ? ` · ${exam.venue}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text="No examination schedule has been published for your registered subjects." />
              )}
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Recent internal marks">
              <DataTable
                search={globalSearch}
                rows={marks.slice(0, 4).map((mark) => ({
                  code: mark.subject.subject_code,
                  assessment: mark.assessment_name,
                  score: `${mark.marks_obtained} / ${mark.maximum_marks}`,
                  date: formatDate(mark.assessment_date),
                }))}
                columns={[
                  { key: "code", label: "Subject" },
                  { key: "assessment", label: "Assessment" },
                  { key: "score", label: "Score" },
                  { key: "date", label: "Date" },
                ]}
              />
            </Panel>
            <Panel
              title="Latest notifications"
              action={
                <Link
                  href={linkFor("notifications")}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-300"
                >
                  View all
                </Link>
              }
            >
              {notifications.length ? (
                <div className="space-y-3">
                  {notifications.slice(0, 3).map((notification) => (
                    <div
                      key={notification.notification_id}
                      className="flex gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
                    >
                      <span className="mt-0.5 rounded-lg bg-indigo-100 p-2 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        <Bell size={14} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {notification.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                          {notification.message}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDate(notification.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text="No notifications have been sent to your account." />
              )}
            </Panel>
          </div>
        </div>
      );
    }

    if (section === "attendance") {
      const rows = attendanceRecords.map((record) => ({
        id: record.attendance_id,
        date: formatDate(record.date),
        subject: record.subject.subject_code,
        topic: record.topic ?? "—",
        hour: record.hour_number ?? "—",
        status: record.status,
      }));
      return (
        <Panel
          title="Attendance records"
          description={`${attendanceRecords.length} sessions recorded · ${
            attendanceValue === null ? "Attendance percentage unavailable" : `${attendanceValue}% attendance`
          }`}
        >
          <DataTable
            rows={rows}
            search={globalSearch}
            filterKey="status"
            filterLabel="All statuses"
            columns={[
              { key: "date", label: "Date" },
              { key: "subject", label: "Subject" },
              { key: "topic", label: "Topic" },
              { key: "hour", label: "Hour" },
              { key: "status", label: "Status" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "subject-attendance") {
      return (
        <Panel
          title="Attendance by registered subject"
          description="The percentage uses only attendance sessions currently recorded for each subject."
        >
          <DataTable
            rows={makeSubjectAttendanceRows(attendanceRecords)}
            search={globalSearch}
            columns={[
              { key: "code", label: "Code" },
              { key: "subject", label: "Subject" },
              { key: "attended", label: "Attended / recorded" },
              { key: "attendance", label: "Attendance" },
              { key: "semester", label: "Semester" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "subjects") {
      return (
        <Panel title="Registered subjects" description={`${subjects.length} records`}>
          <DataTable
            rows={subjects.map((subject) => ({
              code: subject.subject_code,
              subject: subject.subject_name,
              semester: subject.semester,
              credits: subject.credits ?? "—",
              type: subject.subject_type ?? "—",
            }))}
            search={globalSearch}
            columns={[
              { key: "code", label: "Code" },
              { key: "subject", label: "Subject" },
              { key: "semester", label: "Semester" },
              { key: "credits", label: "Credits" },
              { key: "type", label: "Type" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "internal-marks") {
      return (
        <Panel title="Internal assessments" description={`${marks.length} published mark records`}>
          <DataTable
            rows={marks.map((mark) => ({
              id: mark.mark_id,
              subject: `${mark.subject.subject_code} · ${mark.subject.subject_name}`,
              assessment: mark.assessment_name,
              type: mark.assessment_type ?? "—",
              score: `${mark.marks_obtained} / ${mark.maximum_marks}`,
              date: formatDate(mark.assessment_date),
              remarks: mark.remarks ?? "—",
            }))}
            search={globalSearch}
            columns={[
              { key: "subject", label: "Subject" },
              { key: "assessment", label: "Assessment" },
              { key: "type", label: "Type" },
              { key: "score", label: "Score" },
              { key: "date", label: "Date" },
              { key: "remarks", label: "Remarks" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "semester-results") {
      return (
        <div className="space-y-5">
          <Panel title="Published examination results" description={`${results.length} result records`}>
            <DataTable
              rows={results.map((result) => ({
                id: result.result_id,
                examination: result.exam_name ?? "Examination",
                subject: result.subject
                  ? `${result.subject.subject_code} · ${result.subject.subject_name}`
                  : "—",
                marks: result.marks_obtained ?? "—",
                grade: result.grade ?? "—",
                status: result.result_status ?? "—",
              }))}
              search={globalSearch}
              columns={[
                { key: "examination", label: "Examination" },
                { key: "subject", label: "Subject" },
                { key: "marks", label: "Marks" },
                { key: "grade", label: "Grade" },
                { key: "status", label: "Status" },
              ]}
            />
          </Panel>
          <Panel title="Semester marks" description={`${semesterMarks.length} subject records`}>
            <DataTable
              rows={semesterMarks.map((mark) => ({
                id: mark.semester_mark_id,
                semester: mark.semester,
                year: mark.academic_year,
                subject: `${mark.subject.subject_code} · ${mark.subject.subject_name}`,
                marks: `${mark.marks_obtained} / ${mark.maximum_marks}`,
                grade: mark.grade ?? "—",
              }))}
              search={globalSearch}
              columns={[
                { key: "semester", label: "Semester" },
                { key: "year", label: "Academic year" },
                { key: "subject", label: "Subject" },
                { key: "marks", label: "Marks" },
                { key: "grade", label: "Grade" },
              ]}
            />
          </Panel>
        </div>
      );
    }

    if (section === "sgpa-cgpa") {
      return (
        <UnavailablePanel
          title="GPA policy is not available"
          message={unsupportedModules[section] ?? "GPA values are not published by the backend."}
        >
          {semesterMarks.length > 0 && (
            <p className="mt-4 text-xs text-slate-500">
              {semesterMarks.length} semester-mark records are available in{" "}
              <Link
                href={linkFor("semester-results")}
                className="font-semibold text-indigo-600 underline dark:text-indigo-300"
              >
                Semester results
              </Link>
              .
            </p>
          )}
        </UnavailablePanel>
      );
    }

    if (section === "timetable") {
      const rows = (data.timetable ?? []).map((item) => ({
        id: item.timetable_id,
        day: `Day ${item.day_of_week}`,
        time: `${formatTime(item.start_time)} – ${formatTime(item.end_time)}`,
        subject: item.subject
          ? `${item.subject.subject_code} · ${item.subject.subject_name}`
          : "—",
        faculty: item.faculty ?? "—",
        room: item.room ?? "—",
      }));
      return (
        <Panel title="Weekly timetable" description="Class schedule currently assigned to your section.">
          <DataTable
            rows={rows}
            search={globalSearch}
            filterKey="day"
            filterLabel="All days"
            columns={[
              { key: "day", label: "Day" },
              { key: "time", label: "Time" },
              { key: "subject", label: "Subject" },
              { key: "faculty", label: "Faculty" },
              { key: "room", label: "Room" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "arrears") {
      return (
        <Panel
          title="Backend-reported arrears"
          description="Only backend records explicitly marked FAIL, FAILED or ARREAR are included."
        >
          {arrears.length ? (
            <DataTable
              rows={arrears.map((result) => ({
                id: result.result_id,
                examination: result.exam_name ?? "Examination",
                subject: result.subject?.subject_name ?? "—",
                grade: result.grade ?? "—",
                status: result.result_status ?? "—",
              }))}
              search={globalSearch}
              columns={[
                { key: "examination", label: "Examination" },
                { key: "subject", label: "Subject" },
                { key: "grade", label: "Grade" },
                { key: "status", label: "Status" },
              ]}
            />
          ) : (
            <EmptyState text="No arrear status has been recorded in the results available to your account. This is not a separate arrears statement." />
          )}
        </Panel>
      );
    }

    if (section === "examinations") {
      const exams = data.examinations ?? [];
      return (
        <Panel title="Examination schedule" description="Entries are limited to subjects registered to your student profile.">
          <DataTable
            rows={exams.map((exam) => ({
              id: exam.exam_id,
              date: formatDate(exam.exam_date),
              time: `${formatTime(exam.start_time)} – ${formatTime(exam.end_time)}`,
              examination: exam.exam_name,
              type: exam.exam_type ?? "—",
              subject: `${exam.subject.subject_code} · ${exam.subject.subject_name}`,
              venue: exam.venue ?? "—",
            }))}
            search={globalSearch}
            filterKey="type"
            filterLabel="All exam types"
            columns={[
              { key: "date", label: "Date" },
              { key: "time", label: "Time" },
              { key: "examination", label: "Examination" },
              { key: "type", label: "Type" },
              { key: "subject", label: "Subject" },
              { key: "venue", label: "Venue" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "requests" || section === "permissions") {
      return (
        <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
          <Panel
            title={section === "permissions" ? "Request academic permission" : "Submit a request"}
            description="A submission enters the existing faculty review stage. It is never auto-approved."
          >
            <form onSubmit={handleRequestSubmit} className="space-y-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Request type
                <select
                  name="request_type"
                  required
                  defaultValue={section === "permissions" ? "ACADEMIC_PERMISSION" : "LEAVE"}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                >
                  {section === "permissions" ? (
                    <option value="ACADEMIC_PERMISSION">Academic permission</option>
                  ) : (
                    <>
                      <option value="LEAVE">Leave</option>
                      <option value="MEDICAL">Medical</option>
                      <option value="OD">On-duty (OD)</option>
                    </>
                  )}
                  {section === "requests" && (
                    <option value="ACADEMIC_PERMISSION">Academic permission</option>
                  )}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Subject / reason
                <input
                  name="subject"
                  maxLength={200}
                  placeholder="Short summary"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Details
                <textarea
                  name="description"
                  required
                  minLength={1}
                  maxLength={5000}
                  rows={5}
                  placeholder="Include the dates and relevant details for your request."
                  className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              {formMessage && <p className="text-xs text-emerald-600">{formMessage}</p>}
              {formError && <p role="alert" className="text-xs text-rose-600">{formError}</p>}
              <button
                disabled={submitting}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Submitting…" : "Submit for review"}
              </button>
            </form>
          </Panel>
          <Panel title="Recent requests" description="View request history for reviewer decisions and remarks.">
            <RequestCards requests={requests.slice(0, 5)} />
          </Panel>
        </div>
      );
    }

    if (section === "request-tracking") {
      return (
        <Panel title="Your academic requests" description={`${requests.length} requests · history is loaded from the audit records`}>
          <RequestCards requests={requests} />
        </Panel>
      );
    }

    if (section === "faculty-locator") {
      const directory = data.facultyDirectory ?? [];
      return (
        <Panel title="Faculty directory" description="Campus office and availability information published by faculty profiles.">
          <DataTable
            rows={directory.map((faculty) => ({
              name: faculty.full_name,
              role: faculty.faculty_role,
              department: faculty.department
                ? `${faculty.department.department_code} · ${faculty.department.department_name}`
                : "—",
              availability: faculty.availability_status ?? "UNKNOWN",
              office: [
                faculty.office.block,
                faculty.office.floor && `Floor ${faculty.office.floor}`,
                faculty.office.room && `Room ${faculty.office.room}`,
                faculty.office.cabin && `Cabin ${faculty.office.cabin}`,
              ].filter(Boolean).join(" · ") || "Not provided",
            }))}
            search={globalSearch}
            filterKey="availability"
            filterLabel="All availability"
            columns={[
              { key: "name", label: "Faculty" },
              { key: "role", label: "Role" },
              { key: "department", label: "Department" },
              { key: "availability", label: "Availability" },
              { key: "office", label: "Office" },
            ]}
          />
        </Panel>
      );
    }

    if (section === "helpdesk") {
      return (
        <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
          <Panel title="Send an academic query" description="Queries are routed to faculty allocated to the selected registered subject.">
            {subjects.length ? (
              <form onSubmit={handleQuerySubmit} className="space-y-4">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Subject
                  <select
                    name="subject_id"
                    required
                    defaultValue=""
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="" disabled>Select a registered subject</option>
                    {subjects.map((subject) => (
                      <option key={subject.subject_id} value={subject.subject_id}>
                        {subject.subject_code} · {subject.subject_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Title
                  <input
                    name="title"
                    required
                    maxLength={200}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Description
                  <textarea
                    name="description"
                    required
                    maxLength={5000}
                    rows={5}
                    className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                {formMessage && <p className="text-xs text-emerald-600">{formMessage}</p>}
                {formError && <p role="alert" className="text-xs text-rose-600">{formError}</p>}
                <button
                  disabled={submitting}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? "Sending…" : "Send query"}
                </button>
              </form>
            ) : (
              <EmptyState text="A query requires a subject registration. No registered subjects were returned." />
            )}
          </Panel>
          <Panel title="Your helpdesk queries">
            {queries.length ? (
              <div className="space-y-3">
                {queries.map((query) => (
                  <article key={query.query_id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{query.title}</h3>
                      <StatusPill value={query.status} />
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-500">{query.description}</p>
                    {query.reply && (
                      <div className="mt-3 rounded-lg bg-indigo-50 p-3 text-xs leading-5 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                        <strong>Faculty reply:</strong> {query.reply}
                      </div>
                    )}
                    <p className="mt-3 text-[10px] text-slate-400">Opened {formatDate(query.created_at)}</p>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState text="You have not submitted an academic query." />
            )}
          </Panel>
        </div>
      );
    }

    if (section === "notifications") {
      return (
        <Panel title="Campus notifications" description={`${notifications.length} notifications for your account`}>
          {notifications.length ? (
            <div className="space-y-3">
              {notifications.map((notification) => (
                <article key={notification.notification_id} className="flex gap-3 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                  <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300"><Bell size={16} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{notification.title}</h3>
                      <span className="text-[11px] text-slate-400">{formatDate(notification.created_at)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{notification.message}</p>
                  </div>
                  {!notification.is_read && <span className="mt-1 h-2 w-2 rounded-full bg-indigo-500" />}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState text="There are no notifications for your account." />
          )}
        </Panel>
      );
    }

    if (section === "reports") {
      const statusCounts = attendanceRecords.reduce<Record<string, number>>((counts, record) => {
        const status = record.status.toUpperCase();
        counts[status] = (counts[status] ?? 0) + 1;
        return counts;
      }, {});
      return (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Recorded attendance" value={attendanceValue === null ? "—" : `${attendanceValue}%`} footnote={`${attendanceRecords.length} sessions`} icon={Activity} tint="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" />
            <StatCard label="Internal score" value={internalAverage === null ? "—" : `${internalAverage}%`} footnote={`${marks.length} assessments with marks`} icon={Award} tint="bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" />
            <StatCard label="Semester marks" value={String(semesterMarks.length)} footnote="Subject records returned" icon={BookOpen} tint="bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" />
            <StatCard label="Exam results" value={String(results.length)} footnote="Published result records" icon={GraduationCap} tint="bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300" />
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Attendance status breakdown" description="Counts from attendance records returned by the API.">
              {Object.keys(statusCounts).length ? (
                <div className="space-y-4">
                  {Object.entries(statusCounts).map(([status, count]) => (
                    <div key={status} className="grid grid-cols-[88px_1fr_32px] items-center gap-3 text-xs">
                      <span className="font-medium text-slate-500">{status}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <span className="block h-full rounded-full bg-indigo-500" style={{ width: `${percentage(count, attendanceRecords.length)}%` }} />
                      </span>
                      <span className="text-right font-semibold text-slate-700 dark:text-slate-200">{count}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text="No attendance records are available for this report." />
              )}
            </Panel>
            <Panel title="Marks by subject" description="Actual internal scores compared with maximum marks.">
              {marks.length ? (
                <div className="space-y-4">
                  {marks.slice(0, 8).map((mark) => {
                    const score = percentage(mark.marks_obtained, mark.maximum_marks) ?? 0;
                    return (
                      <div key={mark.mark_id} className="grid grid-cols-[minmax(100px,0.8fr)_1fr_48px] items-center gap-3 text-xs">
                        <span className="truncate font-medium text-slate-500">{mark.subject.subject_code} · {mark.assessment_name}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <span className="block h-full rounded-full bg-amber-500" style={{ width: `${score}%` }} />
                        </span>
                        <span className="text-right font-semibold text-slate-700 dark:text-slate-200">{score}%</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState text="No internal marks have been recorded." />
              )}
            </Panel>
          </div>
        </div>
      );
    }

    return (
      <UnavailablePanel
        title="Module unavailable"
        message={unsupportedModules[section] ?? "This module is not connected to a student API."}
      />
    );
  })();

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-[#f5f7fb] text-slate-900 transition-colors dark:bg-[#0b1020] dark:text-slate-100">
        <div className="flex min-h-screen">
          <AnimatePresence>
            {mobileNavOpen && (
              <motion.button
                type="button"
                aria-label="Close navigation"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileNavOpen(false)}
                className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
              />
            )}
          </AnimatePresence>
          <aside
            className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-slate-800 bg-[#11182a] text-slate-300 transition-transform duration-300 lg:static lg:translate-x-0 ${
              mobileNavOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="flex h-[76px] items-center justify-between border-b border-white/[0.07] px-5">
              <Link href={studentBase} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-900/40">
                  <GraduationCap size={19} />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold tracking-wide text-white">SMART CAMPUS</span>
                  <span className="mt-0.5 block text-[9px] font-medium uppercase tracking-[0.16em] text-slate-500">Student portal</span>
                </span>
              </Link>
              <button type="button" aria-label="Close menu" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden"><X size={17} /></button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-5">
              {navigationGroups.map((group) => (
                <div key={group.title} className="mb-6">
                  <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500">{group.title}</p>
                  <nav className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = section === item.id;
                      return (
                        <Link
                          key={item.id}
                          href={linkFor(item.id)}
                          onClick={() => setMobileNavOpen(false)}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] transition ${
                            active
                              ? "bg-indigo-500/15 font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-400/15"
                              : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
                          }`}
                        >
                          <Icon size={15} className={active ? "text-indigo-300" : "text-slate-500"} />
                          {item.title}
                          {item.id === "notifications" && notifications.some((item) => !item.is_read) && (
                            <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400" />
                          )}
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              ))}
            </div>

            <div className="border-t border-white/[0.07] p-3">
              <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-violet-600 text-xs font-bold text-white">
                  {initials(name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{name}</p>
                  <p className="truncate text-[10px] text-slate-500">{session.user.login_id}</p>
                </div>
                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={() => void handleLogout()}
                  disabled={loggingOut}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                >
                  <LogOut size={15} />
                </button>
              </div>
            </div>
          </aside>

          <main className="min-w-0 flex-1">
            <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0b1020]/90 sm:px-7 lg:px-9">
              <div className="flex min-w-0 items-center gap-3">
                <button type="button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)} className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 lg:hidden"><Menu size={17} /></button>
                <div className="min-w-0">
                  <div className="hidden items-center gap-2 text-[10px] text-slate-400 sm:flex">
                    <span>Student portal</span><span>/</span><span className="text-slate-500 dark:text-slate-300">{page.title}</span>
                  </div>
                  <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100 sm:mt-1">{page.title}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                <label className="hidden h-9 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 sm:flex dark:border-slate-700 dark:bg-slate-900 md:w-56">
                  <Search size={14} className="shrink-0 text-slate-400" />
                  <input
                    aria-label="Search current records"
                    value={globalSearch}
                    onChange={(event) => setGlobalSearch(event.target.value)}
                    placeholder="Search records..."
                    className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
                  />
                </label>
                <button
                  type="button"
                  aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                  onClick={() =>
                    setDarkMode((current) => {
                      const next = !current;
                      window.localStorage.setItem(
                        "smart-campus-theme",
                        next ? "dark" : "light",
                      );
                      return next;
                    })
                  }
                  className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  {darkMode ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <Link href={linkFor("notifications")} aria-label="Notifications" className="relative rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  <Bell size={16} />
                  {notifications.some((item) => !item.is_read) && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 ring-2 ring-white dark:ring-slate-900" />}
                </Link>
                <button
                  type="button"
                  onClick={() => setRefresh((current) => current + 1)}
                  aria-label="Refresh records"
                  className="hidden rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 sm:block"
                >
                  Refresh
                </button>
              </div>
            </header>

            <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-300">
                    Student workspace
                  </p>
                  <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    {page.title}
                  </h1>
                  <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">{page.description}</p>
                </div>
                <p className="hidden text-[11px] font-medium text-slate-400 sm:block">
                  {new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date())}
                </p>
              </div>

              {error && !loading && (
                <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="font-semibold">Some student records could not be loaded</p>
                    <p className="mt-1">{error}</p>
                  </div>
                  <button type="button" onClick={() => setRefresh((current) => current + 1)} className="font-semibold underline">Retry</button>
                </div>
              )}
              {formError && section !== "requests" && section !== "permissions" && section !== "helpdesk" && (
                <p role="alert" className="mb-4 text-xs text-rose-600">{formError}</p>
              )}
              <AnimatePresence mode="wait">
                <motion.div
                  key={section}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                >
                  {content}
                </motion.div>
              </AnimatePresence>
              <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4 text-[10px] text-slate-400 dark:border-slate-800">
                <span>Smart Campus · Student services</span>
                <span>Records are served by your authenticated campus account</span>
              </footer>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 py-7 text-center dark:border-slate-700">
      <span className="mb-2 rounded-xl bg-slate-100 p-2.5 text-slate-400 dark:bg-slate-800"><FileText size={17} /></span>
      <p className="max-w-md text-xs leading-5 text-slate-500">{text}</p>
    </div>
  );
}

function StatusPill({ value }: { value: string }) {
  const normalized = value.toUpperCase();
  const color =
    normalized === "APPROVED" || normalized === "ANSWERED" || normalized === "PUBLISHED"
      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
      : normalized === "REJECTED" || normalized === "FAILED"
        ? "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
        : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${color}`}>{value.replaceAll("_", " ")}</span>;
}

function RequestCards({ requests }: { requests: AcademicRequest[] }) {
  if (!requests.length) {
    return <EmptyState text="You have no academic requests yet." />;
  }
  return (
    <div className="space-y-4">
      {requests.map((request) => (
        <article key={request.request_id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{request.subject || request.request_type.replaceAll("_", " ")}</p>
              <p className="mt-1 text-[11px] text-slate-400">Request #{request.request_id} · {request.request_type.replaceAll("_", " ")} · {formatDate(request.created_at)}</p>
            </div>
            <StatusPill value={request.request_status} />
          </div>
          <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-500">{request.description}</p>
          <RequestTimeline request={request} />
        </article>
      ))}
    </div>
  );
}

function UnavailablePanel({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <Panel title={title}>
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
        <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-300" />
        <div>
          <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Not connected to an available backend service</p>
          <p className="mt-1 text-xs leading-5 text-amber-800/80 dark:text-amber-200/70">{message}</p>
          {children}
        </div>
      </div>
    </Panel>
  );
}
