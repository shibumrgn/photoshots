"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { FormEvent, useState } from "react";
import { API } from "@/constants/API";

type AuthFormMode = "login" | "register";

type AuthFormProps = {
  mode: AuthFormMode;
  initialEmail?: string;
  initialNotice?: string;
  initialNoticeTone?: "success" | "error";
  inviteToken?: string;
  redirectTo?: string;
};

const formCopy = {
  login: {
    eyebrow: "Welcome back",
    title: "Log in to Photoshots",
    description: "Use your account to keep your workspace connected.",
    submitLabel: "Log in",
    pendingLabel: "Logging in...",
    alternateText: "Need an account?",
    alternateHref: "/register",
    alternateLabel: "Register",
    endpoint: API.AUTH_LOGIN,
  },
  register: {
    eyebrow: "Create account",
    title: "Register for Photoshots",
    description: "Start with an email and a secure password.",
    submitLabel: "Create account",
    pendingLabel: "Creating account...",
    successMessage: "Check your email to verify your account before logging in.",
    alternateText: "Already registered?",
    alternateHref: "/login",
    alternateLabel: "Log in",
    endpoint: API.AUTH_REGISTER,
  },
};

const AuthForm = ({
  mode,
  initialEmail = "",
  initialNotice = "",
  initialNoticeTone = "success",
  inviteToken = "",
  redirectTo = "/",
}: AuthFormProps) => {
  const router = useRouter();
  const copy = formCopy[mode];
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(initialNotice);
  const [noticeTone, setNoticeTone] = useState(initialNoticeTone);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    try {
      const response = await fetch(copy.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          ...(mode === "register" ? { inviteToken } : {}),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      if (mode === "register") {
        setEmail("");
        setPassword("");
        setNotice(data.message ?? formCopy.register.successMessage);
        setNoticeTone("success");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white px-6 py-7 shadow-xl shadow-slate-300/40">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
        {copy.eyebrow}
      </p>
      <h1 className="mt-2 text-xl font-semibold text-slate-950">
        {copy.title}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        {copy.description}
      </p>

      <form className="mt-6 space-y-4" onSubmit={submit}>
        <label className="block">
          <span className="text-xs font-semibold text-slate-600">Email</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            readOnly={mode === "register" && Boolean(inviteToken && initialEmail)}
            required
            className={
              mode === "register" && Boolean(inviteToken && initialEmail)
                ? "mt-2 h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 outline-none"
                : "mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            }
            placeholder="you@example.com"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-slate-600">Password</span>
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            className="mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            placeholder="At least 8 characters"
          />
        </label>

        {error ? (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        {notice ? (
          <p
            className={
              noticeTone === "error"
                ? "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                : "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
            }
          >
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-10 w-full rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
        >
          {isSubmitting ? copy.pendingLabel : copy.submitLabel}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-500">
        {copy.alternateText}{" "}
        <Link
          href={copy.alternateHref}
          className="font-semibold text-blue-700 hover:text-blue-800"
        >
          {copy.alternateLabel}
        </Link>
      </p>
    </div>
  );
};

export default AuthForm;
