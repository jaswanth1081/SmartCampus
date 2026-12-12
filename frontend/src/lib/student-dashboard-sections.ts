export const STUDENT_SECTIONS = [
  "overview",
  "attendance",
  "subject-attendance",
  "subjects",
  "internal-marks",
  "semester-results",
  "sgpa-cgpa",
  "timetable",
  "arrears",
  "examinations",
  "hall-tickets",
  "requests",
  "permissions",
  "request-tracking",
  "question-papers",
  "hardware-submissions",
  "faculty-locator",
  "helpdesk",
  "notifications",
  "reports",
] as const;

export type StudentSection = (typeof STUDENT_SECTIONS)[number];

export function isStudentSection(value: string): value is StudentSection {
  return STUDENT_SECTIONS.some((section) => section === value);
}
