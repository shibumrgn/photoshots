import { NextRequest, NextResponse } from "next/server";
import { isConfigured } from "@/server/config";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const ready = isConfigured();
  if (path === "/setup") {
    return ready
      ? NextResponse.redirect(new URL("/login", request.url))
      : NextResponse.next();
  }
  if (path === "/api/setup") return NextResponse.next();
  if (!ready) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Complete setup first." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/setup", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|favicon.ico).*)"],
};
