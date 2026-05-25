import { redirect } from "next/navigation";
import React from "react";
import AuthForm from "@/components/auth/AuthForm";
import AuthPageShell from "@/components/auth/AuthPageShell";
import { getCurrentUser } from "@/server/auth";

type RegisterPageProps = {
  searchParams?: {
    email?: string;
    invite?: string;
  };
};

const RegisterPage = async ({ searchParams }: RegisterPageProps) => {
  const user = await getCurrentUser();

  if (user) {
    redirect("/");
  }

  return (
    <AuthPageShell>
      <AuthForm
        mode="register"
        initialEmail={searchParams?.email ?? ""}
        initialNotice={
          searchParams?.invite
            ? "Choose a password to accept your invitation."
            : "A valid invitation is required to create an account."
        }
        initialNoticeTone={searchParams?.invite ? "success" : "error"}
        inviteToken={searchParams?.invite ?? ""}
      />
    </AuthPageShell>
  );
};

export default RegisterPage;
