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

  return "Your library";
};

const DashboardShell = ({ user, section }: DashboardShellProps) => {
  const visibleNavItems = navItems.filter(
    (item) => item.section !== "admin" || user.role === "admin"
  );

  return (
    <main className="dashboard">
      <div className="dashboard__frame">
        <header className="dashboard__header">
          <Link href="/" className="dashboard__brand">
            <span className="dashboard__brand-mark" aria-hidden="true">P</span>
            <span>Photoshots</span>
          </Link>

          <div className="dashboard__header-actions">
            <Link
              href="/editor"
              className="dashboard__editor-link"
            >
              Open editor
            </Link>
            <AuthStatus compact />
          </div>
        </header>

        <div className="dashboard__content">
          <div className="dashboard__heading">
            <h1>{getSectionTitle(section)}</h1>
            {section === "media" ? <p>Organize, share, and return to your photographs.</p> : null}
          </div>
          <nav className="dashboard__nav" aria-label="Dashboard sections">
              {visibleNavItems.map((item) => {
                const isActive = item.section === section;

                return (
                  <Link
                    key={item.section}
                    href={`/?section=${item.section}`}
                    className="dashboard__nav-link"
                    aria-current={isActive ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
          </nav>

          <section className="dashboard__main">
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
