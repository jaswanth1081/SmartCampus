import { NextResponse } from "next/server";

import {
  backendApiUrl,
  readBackendJson,
  responseMessage,
} from "@/lib/backend-api";

type JsonRecord = Record<string, unknown>;

const actionFields: Record<string, string[]> = {
  verify: ["register_number", "date_of_birth"],
  confirm: ["challenge_id", "code"],
  activate: ["challenge_id", "password", "password_confirmation"],
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ status: "error", message }, { status });
}

function isCrossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
) {
  if (isCrossOrigin(request)) {
    return errorResponse(
      "Cross-origin activation requests are not allowed.",
      403,
    );
  }

  const { action } = await context.params;
  const allowedFields = actionFields[action];
  if (!allowedFields) {
    return errorResponse("Unknown activation action.", 404);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Request body must be valid JSON.", 400);
  }
  if (
    !isRecord(body) ||
    Object.keys(body).length !== allowedFields.length ||
    !allowedFields.every((field) => field in body)
  ) {
    return errorResponse("Invalid activation request.", 400);
  }

  let upstream: Response;
  try {
    upstream = await fetch(
      backendApiUrl(`/api/auth/student-activation/${action}`),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
  } catch {
    return errorResponse("The Smart Campus backend is unavailable.", 503);
  }

  const payload = await readBackendJson(upstream);
  if (!upstream.ok) {
    return errorResponse(
      responseMessage(payload, "Student activation could not be completed."),
      upstream.status,
    );
  }
  if (!isRecord(payload) || payload.status !== "success") {
    return errorResponse("The backend returned an invalid activation response.", 502);
  }

  return NextResponse.json(payload, { status: upstream.status });
}
