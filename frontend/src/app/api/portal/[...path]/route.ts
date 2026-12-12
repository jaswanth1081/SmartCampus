import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  AUTH_COOKIE_NAME,
  backendApiUrl,
  readBackendJson,
  responseMessage,
} from "@/lib/backend-api";

const readRoutes = [
  /^parent\/(?:profile|children)$/,
  /^parent\/child\/\d+\/(?:attendance|marks|semester-marks|results|performance|notifications|timetable|examinations|arrears|requests)$/,
  /^faculty\/(?:profile|subjects|assessments|students|queries|requests)$/,
  /^coe\/(?:dashboard|examinations|results|approvals|faculty-activity|subjects|audit-logs)$/,
  /^coe\/examinations\/\d+\/(?:attendance|students)$/,
];

const writeRoutes = [
  /^faculty\/(?:attendance|assessments|marks|availability)$/,
  /^faculty\/(?:queries\/\d+\/reply|requests\/\d+\/decision)$/,
  /^coe\/(?:examinations|results|notifications)$/,
  /^coe\/examinations\/\d+\/attendance$/,
  /^coe\/approvals\/\d+\/decision$/,
];

function errorResponse(message: string, status: number) {
  return NextResponse.json({ status: "error", message }, { status });
}

function isCrossOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

async function proxyPortalRequest(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
  method: "GET" | "POST",
) {
  if (method === "POST" && isCrossOrigin(request)) {
    return errorResponse("Cross-origin portal requests are not allowed.", 403);
  }

  const { path } = await context.params;
  const endpoint = path.join("/");
  const allowed =
    path.length > 0 &&
    path.every((segment) => segment !== "." && segment !== "..") &&
    (method === "GET"
      ? readRoutes.some((pattern) => pattern.test(endpoint))
      : writeRoutes.some((pattern) => pattern.test(endpoint)));
  if (!allowed) {
    return errorResponse("Portal API endpoint not found.", 404);
  }

  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return errorResponse("Authentication is required.", 401);
  }

  let upstream: Response;
  try {
    upstream = await fetch(
      `${backendApiUrl(`/api/${path.map(encodeURIComponent).join("/")}`)}${new URL(request.url).search}`,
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
    return errorResponse("The backend returned an invalid portal response.", 502);
  }

  const response = NextResponse.json(
    upstream.ok
      ? payload
      : {
          status: "error",
          message: responseMessage(payload, "Portal request failed."),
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
  return proxyPortalRequest(request, context, "GET");
}

export async function POST(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  return proxyPortalRequest(request, context, "POST");
}
