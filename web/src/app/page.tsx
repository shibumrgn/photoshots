import Link from "next/link";
import React from "react";
import AuthStatus from "@/components/auth/AuthStatus";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { getCurrentUser } from "@/server/auth";

const features = [
  "Local browser editing",
  "HEIC and Sony ARW previews",
  "Canvas-based adjustments",
  "PNG export",
];

type HomeProps = {
  searchParams?: Promise<{
    section?: string;
  }>;
};

const getDashboardSection = (
  section: string | undefined,
  userRole: "user" | "admin"
) => {
  if (section === "account") {
    return "account" as const;
  }

  if (section === "admin" && userRole === "admin") {
    return "admin" as const;
  }

  return "media" as const;
};

const Home = async ({ searchParams }: HomeProps) => {
  const query = await searchParams;
  const user = await getCurrentUser();

  if (user) {
    return (
      <DashboardShell
        user={user}
        section={getDashboardSection(query?.section, user.role)}
      />
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f5f7] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-5 sm:px-6 lg:px-8">
        <header className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm">
              P
            </div>
            <div>
              <p className="text-sm font-semibold leading-4 text-slate-950">
                Photoshots
              </p>
              <p className="text-xs leading-4 text-slate-500">
                Browser photo workspace
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/editor"
              className="hidden h-9 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold leading-5 text-slate-700 shadow-sm transition hover:bg-slate-50 sm:inline-block"
            >
              Open editor
            </Link>
            <AuthStatus />
          </div>
        </header>

        <section className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[0.88fr_1.12fr] lg:py-14">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Photo editing, kept close
            </p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.05] text-slate-950 sm:text-5xl">
              Refine full-quality shots right in your browser.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">
              Photoshots gives you a calm canvas for local image adjustments,
              RAW-friendly previews, quick compare, and clean PNG export.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/editor"
                className="inline-flex h-11 items-center justify-center rounded-md bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Start editing
              </Link>
              <a
                href="#features"
                className="inline-flex h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                View features
              </a>
            </div>
          </div>

          <div
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-300/40"
            aria-label="Photoshots editor preview"
          >
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-[#f8fafc]">
              <div className="flex h-11 items-center justify-between border-b border-slate-200 bg-white/90 px-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-md bg-blue-600 text-xs font-semibold text-white">
                    P
                  </span>
                  <div>
                    <p className="text-xs font-semibold leading-4 text-slate-950">
                      Portrait edit
                    </p>
                    <p className="text-[11px] leading-3 text-slate-500">
                      lossless workspace
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <span className="h-7 w-16 rounded-md border border-slate-300 bg-white" />
                  <span className="h-7 w-20 rounded-md bg-blue-600" />
                </div>
              </div>

              <div className="grid min-h-[420px] grid-cols-1 lg:grid-cols-[220px_1fr]">
                <aside className="border-b border-slate-200 bg-[#fbfbfc] p-4 lg:border-b-0 lg:border-r">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                    Adjustments
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-950">
                    Image Controls
                  </p>
                  <div className="mt-5 space-y-5">
                    {["Brightness", "Contrast", "Haze", "Skin Glow"].map(
                      (label, index) => (
                        <div key={label}>
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-600">
                              {label}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400">
                              {index === 0 ? "108%" : index === 1 ? "96%" : "12%"}
                            </span>
                          </div>
                          <div className="h-1 rounded-full bg-slate-200">
                            <div
                              className="h-1 rounded-full bg-blue-600"
                              style={{ width: `${74 - index * 10}%` }}
                            />
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </aside>

                <div className="stage-mat grid place-items-center p-5">
                  <div className="relative aspect-[4/5] w-[min(100%,280px)] overflow-hidden rounded-sm bg-white shadow-md">
                    <div className="absolute inset-0 bg-[linear-gradient(145deg,#dbeafe_0%,#f8fafc_42%,#fde68a_100%)]" />
                    <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-[linear-gradient(160deg,#0f172a_0%,#334155_64%,#64748b_100%)]" />
                    <div className="absolute left-[19%] top-[17%] h-[34%] w-[32%] rounded-full bg-[#f1d4bd] shadow-sm" />
                    <div className="absolute left-[14%] top-[11%] h-[22%] w-[42%] rounded-t-full bg-slate-900" />
                    <div className="absolute right-[15%] top-[18%] h-[58%] w-[30%] rounded-full bg-white/65 blur-[1px]" />
                    <div className="absolute bottom-4 left-4 right-4 h-16 rounded-md border border-white/30 bg-white/70 backdrop-blur-sm" />
                  </div>
                </div>
              </div>

              <footer className="flex h-10 items-center justify-between border-t border-slate-200 bg-white/80 px-3 text-xs text-slate-500">
                <span>Ready - canvas preview</span>
                <span className="font-semibold tabular-nums text-slate-600">
                  Zoom 100%
                </span>
              </footer>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="grid gap-3 border-t border-slate-200 py-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {features.map((feature) => (
            <div
              key={feature}
              className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm"
            >
              <p className="text-sm font-semibold text-slate-900">{feature}</p>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
};

export default Home;
