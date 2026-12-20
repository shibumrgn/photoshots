import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { backgroundConfigured, createEventToken } from "@/server/background";
import { jsonError } from "@/server/api";

export const runtime = "nodejs";

export const GET = async () => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  if (!backgroundConfigured()) return jsonError("Background processing is unavailable.", 503);
  return NextResponse.json({
    token: await createEventToken(user.id),
    eventsUrl: process.env.NEXT_PUBLIC_BACKGROUND_EVENTS_URL,
  }, { headers: { "cache-control": "no-store" } });
};
