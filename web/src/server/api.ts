import { NextRequest, NextResponse } from "next/server";

export const jsonError = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

export const readJsonBody = async (request: NextRequest) => {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false as const,
      response: jsonError("Request body must be JSON.", 415),
    };
  }

  try {
    return {
      ok: true as const,
      body: (await request.json()) as unknown,
    };
  } catch {
    return {
      ok: false as const,
      response: jsonError("Invalid JSON body.", 400),
    };
  }
};

export const isDuplicateKeyError = (error: unknown) => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};
