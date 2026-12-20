import Link from "next/link";
import React from "react";
import AuthStatus from "./AuthStatus";

type AuthPageShellProps = {
  children: React.ReactNode;
};

const AuthPageShell = ({ children }: AuthPageShellProps) => {
  return (
    <main className="min-h-screen bg-steel-100 text-steel-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
        <header className="flex min-h-20 items-center justify-between border-b border-steel-300">
          <Link href="/" className="flex items-center gap-3">
            <span className="text-xl font-semibold tracking-tight">Photoshots</span>
          </Link>
          <AuthStatus />
        </header>

        <section className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-2 lg:gap-20">
          <div className="hidden lg:block">
            <p className="editorial max-w-[12ch] text-6xl leading-[1.1]">A quieter creative studio.</p>
            <p className="mt-7 max-w-sm text-base leading-7 text-steel-700">Your images deserve a focused space. Sign in to organize your library and continue your work.</p>
          </div>
          <div className="flex justify-center lg:justify-end">{children}</div>
        </section>
      </div>
    </main>
  );
};

export default AuthPageShell;
