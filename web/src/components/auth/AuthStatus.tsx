"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { API } from "@/constants/API";

type PublicUser = {
  id: string;
  name?: string;
  email: string;
  role: "user" | "admin";
  storageLimitBytes: number;
};

type AuthStatusProps = {
  compact?: boolean;
};

const AuthStatus = ({ compact = false }: AuthStatusProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setIsLoading(true);

    fetch(API.AUTH_ME, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          return null;
        }

        const data = (await response.json()) as { user?: PublicUser };
        return data.user ?? null;
      })
      .then((nextUser) => {
        if (!cancelled) {
          setUser(nextUser);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const logout = async () => {
    setIsLoggingOut(true);

    try {
      await fetch(API.AUTH_LOGOUT, {
        method: "POST",
        cache: "no-store",
      });
      setUser(null);
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (isLoading) {
    return (
      <div className="hidden h-8 w-28 rounded-md border border-steel-300 bg-white/70 sm:block" />
    );
  }

  if (user) {
    const displayName = user.name || user.email;
    const shouldShowDisplayName =
      user.role !== "admin" || displayName.toLowerCase() !== "admin";

    return (
      <div className="flex min-w-0 items-center gap-2">
        {shouldShowDisplayName ? (
          <span
            className={`hidden max-w-[180px] truncate text-xs font-medium text-steel-700 sm:inline ${
              compact ? "lg:max-w-[140px]" : ""
            }`}
            title={user.email}
          >
            {displayName}
          </span>
        ) : null}
        <button
          type="button"
          onClick={logout}
          disabled={isLoggingOut}
          className="h-8 rounded-md border border-steel-600 bg-white px-3 text-xs font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isLoggingOut ? "Signing out" : "Logout"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className="h-8 rounded-md border border-steel-600 bg-white px-3 py-1.5 text-xs font-semibold leading-5 text-steel-700 shadow-sm transition hover:bg-steel-100"
      >
        Login
      </Link>
      <Link
        href="/register"
        className={`h-8 rounded-md bg-steel-900 px-3 py-1.5 text-xs font-semibold leading-5 text-white shadow-sm transition hover:bg-steel-800 ${
          compact ? "hidden sm:inline-block" : ""
        }`}
      >
        Register
      </Link>
    </div>
  );
};

export default AuthStatus;
