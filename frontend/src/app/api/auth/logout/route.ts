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

function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clearSessionCookie(response: NextResponse) {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function POST(request: Request) {
  if (isCrossOrigin(request)) {
    return errorResponse("Cross-origin authentication requests are not allowed.", 403);
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({
      status: "success",
      message: "You are already signed out.",
    });
  }

  let upstream: Response;
  try {
    upstream = await fetch(backendApiUrl("/api/auth/logout"), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return clearSessionCookie(
      errorResponse(
        "Signed out on this browser, but the backend could not confirm token revocation.",
        503,
      ),
    );
  }

  const payload = await readBackendJson(upstream);
  if (
    upstream.status !== 401 &&
    (!upstream.ok || !isRecord(payload) || payload.status !== "success")
  ) {
    return clearSessionCookie(
      errorResponse(
        responseMessage(
          payload,
          "Signed out on this browser, but the backend could not revoke the token.",
        ),
        503,
      ),
    );
  }

  return clearSessionCookie(
    NextResponse.json({
      status: "success",
      message: "Logout successful.",
    }),
  );
}
