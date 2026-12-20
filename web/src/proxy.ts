import { NextRequest, NextResponse } from "next/server";
import { isConfigured } from "@/server/config";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const ready = isConfigured();
  if (path === "/configuration") {
    return ready
      ? NextResponse.redirect(new URL("/login", request.url))
      : NextResponse.next();
  }
  if (path === "/setup") return NextResponse.redirect(new URL("/configuration", request.url));
  if (!ready) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Complete setup first." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/configuration", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|favicon.ico).*)"],
};
