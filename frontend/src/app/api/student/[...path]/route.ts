import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  AUTH_COOKIE_NAME,
  backendApiUrl,
  readBackendJson,
  responseMessage,
} from "@/lib/backend-api";

const studentEndpoints = new Set([
  "academic-requests",
  "arrears",
  "attendance",
  "examinations",
  "faculty-directory",
  "marks",
  "notifications",
  "profile",
  "queries",
  "results",
  "semester-marks",
  "subjects",
  "timetable",
]);

function errorResponse(message: string, status: number) {
  return NextResponse.json({ status: "error", message }, { status });
}

function isCrossOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

async function proxyStudentRequest(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
  method: "GET" | "POST",
) {
  if (method === "POST" && isCrossOrigin(request)) {
    return errorResponse("Cross-origin student requests are not allowed.", 403);
  }

  const { path } = await context.params;
  if (
    path.length !== 1 ||
    !studentEndpoints.has(path[0]) ||
    (method === "POST" &&
      path[0] !== "academic-requests" &&
      path[0] !== "queries")
  ) {
    return errorResponse("Student API endpoint not found.", 404);
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return errorResponse("Authentication is required.", 401);
  }

  let upstream: Response;
  try {
    upstream = await fetch(
      `${backendApiUrl(`/api/student/${encodeURIComponent(path[0])}`)}${new URL(request.url).search}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(method === "POST"
            ? { "Content-Type": "application/json" }
            : {}),
        },
        ...(method === "POST" ? { body: await request.text() } : {}),
        cache: "no-store",
      },
    );
  } catch {
    return errorResponse("The Smart Campus backend is unavailable.", 503);
  }

  const payload = await readBackendJson(upstream);
  if (
    upstream.ok &&
    (typeof payload !== "object" ||
      payload === null ||
      !("status" in payload) ||
      payload.status !== "success" ||
      !("data" in payload))
  ) {
    return errorResponse("The backend returned an invalid student response.", 502);
  }

  const response = NextResponse.json(
    upstream.ok
      ? payload
      : {
          status: "error",
          message: responseMessage(payload, "Student request failed."),
        },
    { status: upstream.status },
  );
  if (upstream.status === 401) {
    response.cookies.set(AUTH_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyStudentRequest(request, context, "GET");
}

export async function POST(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyStudentRequest(request, context, "POST");
}
