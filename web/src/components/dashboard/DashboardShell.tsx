import Link from "next/link";
import React from "react";
import AdminInvitePanel from "@/components/admin/AdminInvitePanel";
import AccountDetails from "@/components/account/AccountDetails";
import MediaWorkspace from "@/components/media/MediaWorkspace";
import AuthStatus from "@/components/auth/AuthStatus";
import type { PublicUser } from "@/server/auth";

type DashboardSection = "media" | "account" | "admin";

type DashboardShellProps = {
  user: PublicUser;
  section: DashboardSection;
};

const navItems: { section: DashboardSection; label: string }[] = [
  { section: "media", label: "Media" },
  { section: "account", label: "Account" },
  { section: "admin", label: "Admin" },
];

const getSectionTitle = (section: DashboardSection) => {
  if (section === "account") {
    return "Account";
  }

  if (section === "admin") {
    return "Admin";
  }

  return "Media";
};

const DashboardShell = ({ user, section }: DashboardShellProps) => {
  const visibleNavItems = navItems.filter(
    (item) => item.section !== "admin" || user.role === "admin"
  );

  return (
    <main className="min-h-screen bg-[#f4f5f7] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-5 py-5 sm:px-6 lg:px-8">
        <header className="flex h-14 items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm">
              P
            </div>
            <div>
              <p className="text-sm font-semibold leading-4 text-slate-950">
                Photoshots
              </p>
              <p className="text-xs leading-4 text-slate-500">
                Dashboard
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/editor"
              className="hidden h-9 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold leading-5 text-slate-700 shadow-sm transition hover:bg-slate-50 sm:inline-block"
            >
              Open editor
            </Link>
            <AuthStatus compact />
          </div>
        </header>

        <div className="grid flex-1 gap-6 py-8 lg:grid-cols-[220px_1fr]">
          <aside className="self-start rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-xl shadow-slate-300/40">
            <nav className="flex gap-2 lg:flex-col">
              {visibleNavItems.map((item) => {
                const isActive = item.section === section;

                return (
                  <Link
                    key={item.section}
                    href={`/?section=${item.section}`}
                    className={`h-9 rounded-md px-3 py-2 text-sm font-semibold leading-5 transition ${
                      isActive
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <section className="min-w-0">
            <div className="mb-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Dashboard
              </p>
              <h1 className="mt-2 text-2xl font-semibold text-slate-950">
                {getSectionTitle(section)}
              </h1>
            </div>

            {section === "media" ? <MediaWorkspace /> : null}
            {section === "account" ? <AccountDetails /> : null}
            {section === "admin" ? (
              <AdminInvitePanel adminEmail={user.email} />
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
};

export default DashboardShell;
