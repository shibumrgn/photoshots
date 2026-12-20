"use client";

import React, { FormEvent, useState } from "react";
import { API } from "@/constants/API";

type AdminInvitePanelProps = {
  adminEmail: string;
};

const AdminInvitePanel = ({ adminEmail }: AdminInvitePanelProps) => {
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [invitationUrl, setInvitationUrl] = useState("");

  const sendInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSending(true);
    setMessage("");
    setError("");
    setInvitationUrl("");

    try {
      const response = await fetch(API.ADMIN_INVITATIONS, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        invitationUrl?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }

      setEmail("");
      setMessage(data.message ?? "Invitation sent.");
      setInvitationUrl(data.invitationUrl ?? "");
    } catch (inviteError) {
      setError(
        inviteError instanceof Error
          ? inviteError.message
          : "Unable to send invitation."
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-steel-300 bg-white px-5 py-5 ">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-steel-700">
        Admin
      </p>
      <h2 className="mt-2 text-xl font-semibold text-steel-900">
        Invite users
      </h2>
      <p className="mt-2 text-sm leading-6 text-steel-700">
        Invite someone by email, or create a link to share directly when email
        service is not configured. Admin access is active for {adminEmail}.
      </p>

      <form className="mt-6 flex flex-col gap-3 sm:flex-row" onSubmit={sendInvite}>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Email address</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            placeholder="new-user@example.com"
            className="h-10 w-full rounded-md border border-steel-600 bg-white px-3 text-sm text-steel-900 outline-none transition placeholder:text-steel-700 focus:border-steel-700 focus:ring-2 focus:ring-steel-300"
          />
        </label>
        <button
          type="submit"
          disabled={isSending}
          className="h-10 rounded-md bg-steel-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-steel-800 disabled:cursor-not-allowed disabled:bg-steel-500"
        >
          {isSending ? "Sending..." : "Send invite"}
        </button>
      </form>

      {message ? (
        <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          {message}
        </p>
      ) : null}
      {invitationUrl ? (
        <div className="mt-4 rounded-lg border border-steel-300 bg-steel-100 p-3">
          <label htmlFor="manual-invitation-url" className="block text-sm font-semibold text-steel-900">Invitation link</label>
          <p className="mt-1 text-xs text-steel-700">Anyone with this link can register as the invited email address. Share it privately.</p>
          <input id="manual-invitation-url" type="text" readOnly value={invitationUrl} onFocus={(event) => event.target.select()} className="mt-3 h-10 w-full rounded-md border border-steel-600 bg-white px-3 text-sm text-steel-900" />
          <button type="button" className="setup-button setup-button--secondary mt-3" onClick={async () => {
            try {
              await navigator.clipboard.writeText(invitationUrl);
              setMessage("Invitation link copied. Share it privately.");
            } catch {
              setError("Copy failed. Select and copy the link above.");
            }
          }}>Copy link</button>
        </div>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
};

export default AdminInvitePanel;
