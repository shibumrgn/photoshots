"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const groups = [
  { title: "MongoDB", fields: [
    ["MONGODB_URI", "Connection URI", "mongodb://localhost:27017/photoshots"],
    ["MONGODB_DATABASE", "Database name (optional if in URI)", "photoshots"],
  ] },
  { title: "Oracle Object Storage", fields: [
    ["ORACLE_MEDIA_BUCKET_NAMESPACE", "Namespace", ""],
    ["ORACLE_MEDIA_BUCKET_REGION", "Region", ""],
    ["ORACLE_MEDIA_BUCKET_NAME", "Bucket name", ""],
    ["ORACLE_MEDIA_BUCKET_ENDPOINT", "S3-compatible endpoint", "https://..."],
    ["ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID", "Access key ID", ""],
    ["ORACLE_MEDIA_BUCKET_TOKEN", "Secret access key", ""],
  ] },
  { title: "Email via Resend", fields: [
    ["RESEND_API_KEY", "API key", ""],
    ["RESEND_FROM_EMAIL", "From address", "Photoshots <verify@example.com>"],
  ] },
  { title: "First administrator", fields: [
    ["adminEmail", "Email", "admin@example.com"],
    ["adminPassword", "Password (at least 8 characters)", ""],
  ] },
] as const;

const optionalFields = new Set(["MONGODB_DATABASE"]);
const secretFields = new Set(["ORACLE_MEDIA_BUCKET_TOKEN", "RESEND_API_KEY", "adminPassword"]);

export default function SetupPage() {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Setup failed.");
      router.replace("/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Setup failed.");
    } finally {
      setBusy(false);
    }
  };

  return <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
    <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <p className="text-sm font-semibold text-blue-700">Photoshots</p>
      <h1 className="mt-2 text-3xl font-semibold">Set up your workspace</h1>
      <p className="mt-3 text-sm text-slate-600">Connect the services Photoshots uses today. Start with an empty MongoDB database. Your credentials stay on this server.</p>
      <form className="mt-8 space-y-8" onSubmit={submit}>
        {groups.map((group) => <fieldset key={group.title} className="space-y-4">
          <legend className="mb-3 text-lg font-semibold">{group.title}</legend>
          {group.fields.map(([name, label, placeholder]) => <label key={name} className="block text-sm font-medium">
            <span>{label}</span>
            <input
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-normal outline-blue-500"
              name={name}
              type={secretFields.has(name) ? "password" : name === "adminEmail" ? "email" : "text"}
              value={values[name] || ""}
              placeholder={placeholder}
              required={!optionalFields.has(name)}
              onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
              autoComplete="off"
            />
          </label>)}
        </fieldset>)}
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Testing connections…" : "Test connections and finish"}
        </button>
      </form>
    </div>
  </main>;
}
