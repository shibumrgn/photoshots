"use client";

import React, { FormEvent, useEffect, useState } from "react";
import { API } from "@/constants/API";

type PublicUser = {
  id: string;
  name?: string;
  email: string;
  role: "user" | "admin";
  storageLimitBytes: number;
};

type PublicMedia = {
  id: string;
  ownerId: string;
  ownerEmail: string;
  fileName: string;
  contentType: string;
  size: number;
  status: "pending" | "ready";
  sharedWith: {
    userId: string;
    email: string;
    sharedAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

type AccountResponse = {
  user: PublicUser;
  storage: {
    usedBytes: number;
    limitBytes: number;
  };
  sharedByMe: PublicMedia[];
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

const getErrorMessage = async (response: Response) => {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error ?? "Something went wrong. Please try again.";
};

const AccountDetails = () => {
  const [account, setAccount] = useState<AccountResponse | null>(null);
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [busyShareId, setBusyShareId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadAccount = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(API.ACCOUNT, { cache: "no-store" });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = (await response.json()) as AccountResponse;
      setAccount(data);
      setName(data.user.name ?? "");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load account details."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
  }, []);

  const saveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.ACCOUNT, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = (await response.json()) as { user: PublicUser };

      setAccount((currentAccount) =>
        currentAccount
          ? {
              ...currentAccount,
              user: data.user,
            }
          : currentAccount
      );
      setName(data.user.name ?? "");
      setMessage("Account updated.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save name.");
    } finally {
      setIsSaving(false);
    }
  };

  const revokeShare = async (media: PublicMedia, userId: string) => {
    setBusyShareId(`${media.id}:${userId}`);
    setError("");
    setMessage("");

    try {
      const response = await fetch(API.MEDIA_SHARE(media.id), {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const data = (await response.json()) as { media: PublicMedia };

      setAccount((currentAccount) => {
        if (!currentAccount) {
          return currentAccount;
        }

        const nextSharedByMe =
          data.media.sharedWith.length > 0
            ? currentAccount.sharedByMe.map((item) =>
                item.id === data.media.id ? data.media : item
              )
            : currentAccount.sharedByMe.filter((item) => item.id !== data.media.id);

        return {
          ...currentAccount,
          sharedByMe: nextSharedByMe,
        };
      });
      setMessage("Access revoked.");
    } catch (revokeError) {
      setError(
        revokeError instanceof Error
          ? revokeError.message
          : "Unable to revoke access."
      );
    } finally {
      setBusyShareId("");
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-5 text-sm text-slate-500">
        Loading account...
      </div>
    );
  }

  if (!account) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-5 text-sm font-medium text-red-700">
        {error || "Unable to load account details."}
      </div>
    );
  }

  const storagePercent =
    account.storage.limitBytes > 0
      ? Math.min(
          100,
          Math.round(
            (account.storage.usedBytes / account.storage.limitBytes) * 1000
          ) / 10
        )
      : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <section className="rounded-xl border border-slate-200 bg-white px-5 py-5 shadow-xl shadow-slate-300/40">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          Profile
        </p>
        <h1 className="mt-2 text-xl font-semibold text-slate-950">
          Account details
        </h1>

        <form className="mt-6 space-y-4" onSubmit={saveName}>
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Name</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              required
              className="mt-2 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Email</span>
            <input
              type="email"
              value={account.user.email}
              readOnly
              className="mt-2 h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={isSaving}
            className="h-10 w-full rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            {isSaving ? "Saving..." : "Save account"}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-950">Storage</p>
            <p className="text-xs font-medium text-slate-500">
              {storagePercent}%
            </p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600"
              style={{ width: `${storagePercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatBytes(account.storage.usedBytes)} of{" "}
            {formatBytes(account.storage.limitBytes)} used
          </p>
        </div>

        {message ? (
          <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-950">
            Shared by you
          </h2>
          <button
            type="button"
            onClick={loadAccount}
            className="h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        {account.sharedByMe.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-5 text-sm text-slate-500">
            You have not shared any media yet.
          </div>
        ) : (
          <div className="space-y-3">
            {account.sharedByMe.map((media) => (
              <article
                key={media.id}
                className="rounded-lg border border-slate-200 bg-white px-4 py-4 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-950">
                    {media.fileName}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatBytes(media.size)} - {media.contentType} -{" "}
                    {media.status}
                  </p>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                  {media.sharedWith.map((share) => {
                    const shareKey = `${media.id}:${share.userId}`;

                    return (
                      <div
                        key={shareKey}
                        className="flex flex-col gap-2 rounded-md bg-slate-50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-700">
                            {share.email}
                          </p>
                          <p className="text-xs text-slate-400">
                            Shared {new Date(share.sharedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => revokeShare(media, share.userId)}
                          disabled={busyShareId === shareKey}
                          className="h-8 rounded-md border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {busyShareId === shareKey ? "Revoking..." : "Revoke"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default AccountDetails;
