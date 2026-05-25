import { redirect } from "next/navigation";
import React from "react";
import AuthForm from "@/components/auth/AuthForm";
import AuthPageShell from "@/components/auth/AuthPageShell";
import { getCurrentUser } from "@/server/auth";

type LoginPageProps = {
  searchParams?: {
    next?: string;
    verified?: string;
    verification?: string;
  };
};

const getSafeRedirectPath = (value: string | undefined) => {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  return value;
};

const LoginPage = async ({ searchParams }: LoginPageProps) => {
  const user = await getCurrentUser();
  const redirectTo = getSafeRedirectPath(searchParams?.next);

  if (user) {
    redirect(redirectTo);
  }

  const initialNotice =
    searchParams?.verified === "1"
      ? "Email verified. You can log in now."
      : searchParams?.verification === "invalid"
      ? "That verification link is invalid or expired."
      : "";

  return (
    <AuthPageShell>
      <AuthForm
        mode="login"
        initialNotice={initialNotice}
        initialNoticeTone={
          searchParams?.verification === "invalid" ? "error" : "success"
        }
        redirectTo={redirectTo}
      />
    </AuthPageShell>
  );
};

export default LoginPage;
