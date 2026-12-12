import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  AUTH_COOKIE_NAME,
  backendApiUrl,
  readBackendJson,
  responseMessage,
} from "@/lib/backend-api";

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { status: "error", message },
    { status },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return errorResponse("Authentication is required.", 401);
  }

  let upstream: Response;
  try {
    upstream = await fetch(backendApiUrl("/api/auth/me"), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return errorResponse("The Smart Campus backend is unavailable.", 503);
  }

  const payload = await readBackendJson(upstream);
  if (
    upstream.ok &&
    (!isRecord(payload) ||
      payload.status !== "success" ||
      !isRecord(payload.data))
  ) {
    return errorResponse("The backend returned an invalid session response.", 502);
  }
  const response = NextResponse.json(
    upstream.ok
      ? payload
      : {
          status: "error",
          message: responseMessage(payload, "Unable to validate this session."),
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
