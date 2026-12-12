import { NextResponse } from "next/server";

import {
  AUTH_COOKIE_NAME,
  backendApiUrl,
  readBackendJson,
  responseMessage,
} from "@/lib/backend-api";
import { isDashboardRole, isFacultyPortalRole } from "@/lib/auth-contract";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { status: "error", message },
    { status },
  );
}

function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

export async function POST(request: Request) {
  if (isCrossOrigin(request)) {
    return errorResponse("Cross-origin authentication requests are not allowed.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  if (!isRecord(body)) {
    return errorResponse("Request body must be a JSON object.", 400);
  }
  if ("role" in body || "user_type" in body || "faculty_role" in body) {
    return errorResponse("Account roles are determined by the backend.", 400);
  }

  const portal = body.portal;
  if (portal !== "student" && portal !== "parent" && portal !== "faculty") {
    return errorResponse("portal must be student, parent, or faculty.", 400);
  }
  const credentialField = portal === "faculty" ? "staff_id" : "login_id";
  const identifier = body[credentialField];
  if (
    typeof identifier !== "string" ||
    identifier.trim().length === 0 ||
    typeof body.password !== "string" ||
    body.password.length === 0
  ) {
    return errorResponse(
      `${credentialField} and password are required.`,
      400,
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(backendApiUrl("/api/auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        [credentialField]: identifier.trim(),
        password: body.password,
        portal,
      }),
      cache: "no-store",
    });
  } catch {
    return errorResponse("The Smart Campus backend is unavailable.", 503);
  }

  const payload = await readBackendJson(upstream);
  if (!upstream.ok) {
    return errorResponse(
      responseMessage(payload, "Login failed. Check your credentials."),
      upstream.status,
    );
  }
  if (
    !isRecord(payload) ||
    !isRecord(payload.data) ||
    !isDashboardRole(payload.data.role) ||
    typeof payload.data.access_token !== "string" ||
    payload.data.access_token.length === 0 ||
    payload.data.token_type !== "Bearer" ||
    !isRecord(payload.data.user)
  ) {
    return errorResponse("The backend returned an invalid login response.", 502);
  }

  const { access_token: accessToken, ...safeData } = payload.data;
  const facultyRole = payload.data.faculty_role;
  if (
    facultyRole !== null &&
    !isFacultyPortalRole(facultyRole)
  ) {
    return errorResponse("The backend returned an invalid faculty role.", 502);
  }

  const response = NextResponse.json({
    status: "success",
    data: safeData,
  });
  response.cookies.set(AUTH_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 60,
  });
  return response;
}
