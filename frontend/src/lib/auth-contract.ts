export type LoginPortal = "student" | "parent" | "faculty";
export type DashboardRole = LoginPortal | "coe";
export type FacultyPortalRole =
  | "FA"
  | "Batch Coordinator"
  | "HOD"
  | "COE"
  | "Other Faculty";

export interface AuthUser {
  user_id: number;
  login_id: string;
  user_type: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  is_active: boolean;
}

export interface AuthSnapshot {
  user: AuthUser;
  role: DashboardRole;
  faculty_role: FacultyPortalRole | null;
}

export interface LoginData {
  role: DashboardRole;
  faculty_role: FacultyPortalRole | null;
  redirect: string;
  user: AuthUser;
}

interface ApiEnvelope<T> {
  status: "success" | "error";
  data?: T;
  message?: string;
}

export class ApiResponseError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiResponseError";
  }
}

export async function readApiData<T>(response: Response): Promise<T> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiResponseError(
      "The authentication service returned an invalid response.",
      response.status,
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("status" in payload) ||
    (payload.status !== "success" && payload.status !== "error")
  ) {
    throw new ApiResponseError(
      "The authentication service returned an invalid response.",
      response.status,
    );
  }

  const envelope = payload as ApiEnvelope<T>;
  if (!response.ok || envelope.status !== "success") {
    throw new ApiResponseError(
      typeof envelope.message === "string"
        ? envelope.message
        : "Authentication request failed.",
      response.status,
    );
  }

  if (!("data" in envelope)) {
    throw new ApiResponseError(
      "The authentication service response is incomplete.",
      response.status,
    );
  }
  return envelope.data as T;
}

export function isDashboardRole(value: unknown): value is DashboardRole {
  return (
    value === "student" ||
    value === "parent" ||
    value === "faculty" ||
    value === "coe"
  );
}

export function isFacultyPortalRole(
  value: unknown,
): value is FacultyPortalRole {
  return (
    value === "FA" ||
    value === "Batch Coordinator" ||
    value === "HOD" ||
    value === "COE" ||
    value === "Other Faculty"
  );
}

export function dashboardPathForRole(role: DashboardRole): string {
  return `/${role}/dashboard`;
}

export function dashboardPathForSession(
  role: DashboardRole,
  facultyRole: FacultyPortalRole | null,
): string | null {
  if (role === "coe") {
    return facultyRole === "COE" ? "/coe/dashboard" : null;
  }
  if (role === "faculty") {
    return isFacultyPortalRole(facultyRole) && facultyRole !== "COE"
      ? "/faculty/dashboard"
      : null;
  }
  return facultyRole === null ? dashboardPathForRole(role) : null;
}

export function loginPortalForRole(role: DashboardRole): LoginPortal {
  return role === "coe" ? "faculty" : role;
}
