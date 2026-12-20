import React from "react";
import SiteHeader from "@/components/navigation/SiteHeader";

type AuthPageShellProps = {
  children: React.ReactNode;
};

const AuthPageShell = ({ children }: AuthPageShellProps) => {
  return (
    <main className="min-h-screen bg-steel-100 text-steel-900">
      <SiteHeader />
      <div className="auth-page-content mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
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
