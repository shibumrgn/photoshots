"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const steps = [
  {
    title: "MongoDB",
    description: "Connect an empty database for accounts, albums, and media records.",
    fields: [
      ["MONGODB_URI", "Connection URI", "mongodb://localhost:27017/photoshots"],
      ["MONGODB_DATABASE", "Database name (optional if in URI)", "photoshots"],
    ],
  },
  {
    title: "Oracle Object Storage",
    description: "Connect the bucket that will hold original media files.",
    fields: [
      ["ORACLE_MEDIA_BUCKET_NAMESPACE", "Namespace", ""],
      ["ORACLE_MEDIA_BUCKET_REGION", "Region", ""],
      ["ORACLE_MEDIA_BUCKET_NAME", "Bucket name", ""],
      ["ORACLE_MEDIA_BUCKET_ENDPOINT", "S3-compatible endpoint", "https://..."],
      ["ORACLE_MEDIA_BUCKET_ACCESS_KEY_ID", "Access key ID", ""],
      ["ORACLE_MEDIA_BUCKET_TOKEN", "Secret access key", ""],
    ],
  },
  {
    title: "Resend",
    description: "Set up email for invitations, verification, and sharing.",
    fields: [
      ["RESEND_API_KEY", "API key", ""],
      ["RESEND_FROM_EMAIL", "From address", "Photoshots <verify@example.com>"],
    ],
  },
  {
    title: "Administrator",
    description: "Create the first account for this Photoshots installation.",
    fields: [
      ["adminEmail", "Email", "admin@example.com"],
      ["adminPassword", "Password (at least 8 characters)", ""],
    ],
  },
] as const;

const optionalFields = new Set(["MONGODB_DATABASE"]);
const secretFields = new Set(["ORACLE_MEDIA_BUCKET_TOKEN", "RESEND_API_KEY", "adminPassword"]);
const stepTitles = [...steps.map((step) => step.title), "Review"];

export default function SetupPage() {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isReview = stepIndex === steps.length;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!isReview) {
      setStepIndex((current) => current + 1);
      return;
    }

    setBusy(true);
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
      const message = cause instanceof Error ? cause.message : "Setup failed.";
      const failedStep = steps.findIndex((step) => message.startsWith(`${step.title} check failed`));
      if (failedStep >= 0) setStepIndex(failedStep);
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <p className="text-sm font-semibold text-blue-700">Photoshots</p>
        <h1 className="mt-2 text-3xl font-semibold">Set up your workspace</h1>
        <p className="mt-3 text-sm text-slate-600">
          Connect the services this version of Photoshots uses. Configuration is saved on this server.
        </p>

        <nav aria-label="Setup progress" className="mt-8">
          <ol className="grid grid-cols-5 gap-2">
            {stepTitles.map((title, index) => (
              <li key={title} aria-current={index === stepIndex ? "step" : undefined}>
                <div className={`h-1.5 rounded-full ${index <= stepIndex ? "bg-blue-600" : "bg-slate-200"}`} />
                <span className={`mt-2 block text-xs ${index === stepIndex ? "font-semibold text-blue-700" : "text-slate-500"}`}>
                  {title}
                </span>
              </li>
            ))}
          </ol>
        </nav>

        <form className="mt-9" onSubmit={submit}>
          {isReview ? (
            <section>
              <h2 className="text-xl font-semibold">Review your setup</h2>
              <p className="mt-2 text-sm text-slate-600">
                Photoshots will test each connection, create the administrator, and save the configuration.
              </p>
              <dl className="mt-6 divide-y divide-slate-200 rounded-lg border border-slate-200 px-4">
                {steps.map((step, index) => (
                  <div key={step.title} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <div>
                      <dt className="font-medium">{step.title}</dt>
                      <dd className="mt-1 break-all text-slate-500">
                        {index === 0 ? values.MONGODB_DATABASE || "Database from URI" :
                          index === 1 ? values.ORACLE_MEDIA_BUCKET_NAME :
                          index === 2 ? values.RESEND_FROM_EMAIL : values.adminEmail}
                      </dd>
                    </div>
                    <button type="button" className="font-semibold text-blue-700 hover:underline" onClick={() => setStepIndex(index)}>
                      Edit
                    </button>
                  </div>
                ))}
              </dl>
            </section>
          ) : (
            <fieldset className="space-y-5">
              <legend className="text-xl font-semibold">{steps[stepIndex].title}</legend>
              <p className="text-sm text-slate-600">{steps[stepIndex].description}</p>
              {steps[stepIndex].fields.map(([name, label, placeholder]) => (
                <label key={name} className="block text-sm font-medium">
                  <span>{label}</span>
                  <input
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-normal outline-blue-500"
                    name={name}
                    type={secretFields.has(name) ? "password" : name === "adminEmail" ? "email" : "text"}
                    value={values[name] || ""}
                    placeholder={placeholder}
                    required={!optionalFields.has(name)}
                    minLength={name === "adminPassword" ? 8 : undefined}
                    onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
                    autoComplete="off"
                  />
                </label>
              ))}
            </fieldset>
          )}

          {error && <p role="alert" className="mt-6 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 pt-6">
            <button
              type="button"
              className="rounded-md px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              disabled={stepIndex === 0 || busy}
              onClick={() => { setError(""); setStepIndex((current) => current - 1); }}
            >
              Back
            </button>
            <button disabled={busy} className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {busy ? "Testing connections…" : isReview ? "Test connections and finish" : "Continue"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
