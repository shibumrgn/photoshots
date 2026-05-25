import Link from "next/link";
import React from "react";
import AuthStatus from "./AuthStatus";

type AuthPageShellProps = {
  children: React.ReactNode;
};

const AuthPageShell = ({ children }: AuthPageShellProps) => {
  return (
    <main className="min-h-screen bg-[#f4f5f7] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-5 sm:px-6 lg:px-8">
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
                Browser photo workspace
              </p>
            </div>
          </Link>
          <AuthStatus />
        </header>

        <section className="grid flex-1 place-items-center py-10">
          {children}
        </section>
      </div>
    </main>
  );
};

export default AuthPageShell;
