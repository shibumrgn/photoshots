import { redirect } from "next/navigation";
import React from "react";
import AuthForm from "@/components/auth/AuthForm";
import AuthPageShell from "@/components/auth/AuthPageShell";
import { getCurrentUser } from "@/server/auth";

type RegisterPageProps = {
  searchParams?: Promise<{
    email?: string;
    invite?: string;
  }>;
};

const RegisterPage = async ({ searchParams }: RegisterPageProps) => {
  const query = await searchParams;
  const user = await getCurrentUser();

  if (user) {
    redirect("/");
  }

  return (
    <AuthPageShell>
      <AuthForm
        mode="register"
        initialEmail={query?.email ?? ""}
        initialNotice={
          query?.invite
            ? "Choose a password to accept your invitation."
            : "A valid invitation is required to create an account."
        }
        initialNoticeTone={query?.invite ? "success" : "error"}
        inviteToken={query?.invite ?? ""}
      />
    </AuthPageShell>
  );
};

export default RegisterPage;
