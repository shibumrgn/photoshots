import { NextResponse } from "next/server";
import { sessionCookieOptions, SESSION_COOKIE_NAME } from "@/server/auth";

export const runtime = "nodejs";

export const POST = async () => {
  const response = NextResponse.json({ ok: true });

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...sessionCookieOptions,
    maxAge: 0,
  });

  return response;
};
