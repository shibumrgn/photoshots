"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import AuthStatus from "@/components/auth/AuthStatus";

type SiteHeaderProps = {
  children?: ReactNode;
};

export default function SiteHeader({ children }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="site-header__brand" aria-label="Photoshots home">
          <span className="site-header__brand-mark" aria-hidden="true">P</span>
          <span>Photoshots</span>
        </Link>
        <div className="site-header__actions">
          {children}
          <AuthStatus compact />
        </div>
      </div>
    </header>
  );
}
