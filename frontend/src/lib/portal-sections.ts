export const parentSections = [
  "overview",
  "attendance-monitoring",
  "internal-marks",
  "semester-results",
  "sgpa-cgpa",
  "arrears",
  "timetable",
  "examination-updates",
  "request-tracking",
  "notifications",
  "academic-reports",
] as const;

export const facultySections = [
  "overview",
  "my-students",
  "attendance-management",
  "internal-marks-management",
  "subject-management",
  "student-requests",
  "approvals",
  "academic-permissions",
  "faculty-availability",
  "faculty-locator",
  "hardware-submissions",
  "helpdesk",
  "announcements",
  "notifications",
  "reports",
] as const;

export const coeSections = [
  "overview",
  "examination-management",
  "examination-schedules",
  "hall-tickets",
  "results-management",
  "arrear-management",
  "academic-permissions",
  "approvals",
  "question-papers",
  "reports",
  "audit-logs",
] as const;

export type ParentSection = (typeof parentSections)[number];
export type FacultySection = (typeof facultySections)[number];
export type CoeSection = (typeof coeSections)[number];

export function isPortalSection(
  portal: "parent" | "faculty" | "coe",
  section: string,
) {
  if (portal === "parent") {
    return parentSections.some((value) => value === section);
  }
  if (portal === "faculty") {
    return facultySections.some((value) => value === section);
  }
  return coeSections.some((value) => value === section);
}
