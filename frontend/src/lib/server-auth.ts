import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  AUTH_COOKIE_NAME,
  backendApiUrl,
  readBackendJson,
  responseMessage,
} from "@/lib/backend-api";
import {
  dashboardPathForSession,
  isDashboardRole,
  isFacultyPortalRole,
  loginPortalForRole,
  type AuthSnapshot,
  type DashboardRole,
} from "@/lib/auth-contract";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAuthSnapshot(value: unknown): value is AuthSnapshot {
  if (!isRecord(value) || !isRecord(value.user)) return false;
  const { role, faculty_role: facultyRole, user } = value;
  return (
    isDashboardRole(role) &&
    typeof user.user_id === "number" &&
    typeof user.login_id === "string" &&
    typeof user.full_name === "string" &&
    (facultyRole === null || isFacultyPortalRole(facultyRole))
  );
}

export async function verifyDashboardSession(
  portal: DashboardRole,
): Promise<{ session: AuthSnapshot } | { error: string }> {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    redirect(`/login/${loginPortalForRole(portal)}`);
  }

  let upstream: Response;
  try {
    upstream = await fetch(backendApiUrl("/api/auth/me"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return { error: "The Smart Campus backend is unavailable. Try again shortly." };
  }

  const payload = await readBackendJson(upstream);
  if (upstream.status === 401) {
    redirect(`/login/${loginPortalForRole(portal)}`);
  }
  if (!upstream.ok) {
    return {
      error: responseMessage(
        payload,
        "The backend could not verify this session.",
      ),
    };
  }
  if (
    !isRecord(payload) ||
    payload.status !== "success" ||
    !isAuthSnapshot(payload.data)
  ) {
    return { error: "The backend returned an invalid session response." };
  }

  const dashboard = dashboardPathForSession(
    payload.data.role,
    payload.data.faculty_role,
  );
  if (!dashboard) {
    return { error: "The backend returned an invalid account role." };
  }
  if (dashboard !== `/${portal}/dashboard`) {
    redirect(dashboard);
  }

  return { session: payload.data };
}
