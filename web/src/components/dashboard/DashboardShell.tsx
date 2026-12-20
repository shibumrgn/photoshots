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
    <main className="min-h-screen bg-steel-100 text-steel-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
        <header className="flex min-h-20 items-center justify-between border-b border-steel-300">
          <Link href="/" className="flex items-center gap-3">
            <span className="text-xl font-semibold tracking-tight">Photoshots</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/editor"
              className="hidden h-9 rounded-md border border-steel-600 bg-white px-4 py-2 text-sm font-semibold leading-5 text-steel-700 shadow-sm transition hover:bg-steel-100 sm:inline-block"
            >
              Open editor
            </Link>
            <AuthStatus compact />
          </div>
        </header>

        <div className="grid flex-1 gap-8 py-9 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-12">
          <aside className="self-start border-b border-steel-300 pb-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-5">
            <nav className="flex gap-2 lg:flex-col" aria-label="Dashboard sections">
              {visibleNavItems.map((item) => {
                const isActive = item.section === section;

                return (
                  <Link
                    key={item.section}
                    href={`/?section=${item.section}`}
                    className={`min-h-11 rounded-lg px-4 py-3 text-sm font-semibold leading-5 transition-colors ${
                      isActive
                        ? "bg-steel-900 text-white"
                        : "text-steel-700 hover:bg-steel-200"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <section className="min-w-0">
            <div className="mb-7">
              <h1 className="text-[32px] font-semibold leading-tight text-steel-900">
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
