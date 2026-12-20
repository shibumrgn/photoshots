"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const steps = [
  {
    title: "Access",
    description: "Enter the one-time setup code shown in the server terminal. It confirms you control this installation.",
    fields: [["setupToken", "Setup code", "64-character code"]],
  },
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
    description: "Optional. Add Resend for emailed invitations and verification, or skip it and share invitation links yourself.",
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

const optionalFields = new Set(["MONGODB_DATABASE", "RESEND_API_KEY", "RESEND_FROM_EMAIL"]);
const secretFields = new Set(["setupToken", "ORACLE_MEDIA_BUCKET_TOKEN", "RESEND_API_KEY", "adminPassword"]);
const stepTitles = [...steps.map((step) => step.title), "Review"];

export default function SetupPage() {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isReview = stepIndex === steps.length;

  useEffect(() => {
    fetch("/api/setup", { cache: "no-store" }).then((response) => {
      if (!response.ok) setError("Unable to prepare setup. Check the server terminal.");
    }).catch(() => setError("Unable to contact the setup server."));
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!isReview) {
      if (stepIndex === 3 && Boolean(values.RESEND_API_KEY?.trim()) !== Boolean(values.RESEND_FROM_EMAIL?.trim())) {
        setError("Enter both Resend fields, or leave both blank to skip email.");
        return;
      }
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
    <main className="min-h-screen bg-steel-100 text-steel-900 lg:grid lg:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.18fr)]">
      <aside className="setup-intro flex min-h-24 flex-col justify-between px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
        <p className="text-lg font-semibold tracking-tight">Photoshots</p>
        <div className="hidden max-w-md lg:block">
          <h1 className="editorial text-5xl leading-[1.12]">A quieter place for your photographs.</h1>
          <p className="setup-intro__support mt-6 max-w-sm text-base leading-7">Connect the services your workspace needs, then start with your own images.</p>
        </div>
        <p className="setup-intro__support hidden text-xs lg:block">Your setup is saved on this server.</p>
      </aside>
      <div className="flex min-h-[calc(100vh-80px)] items-center px-4 py-10 sm:px-8 lg:min-h-screen lg:px-12">
      <div className="mx-auto w-full max-w-[620px] rounded-xl bg-white px-6 py-8 sm:px-10 sm:py-10">
        <p className="text-sm font-medium text-steel-700">Step {stepIndex + 1} of {stepTitles.length}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Set up your workspace</h2>
        <p className="mt-3 text-sm leading-6 text-steel-700">Enter your own service credentials. Photoshots will check them before creating the workspace.</p>

        <nav aria-label="Setup progress" className="mt-9">
          <ol className="setup-progress">
            {stepTitles.map((title, index) => (
              <li
                key={title}
                className="setup-progress__step"
                data-state={index === stepIndex ? "current" : index < stepIndex ? "complete" : "upcoming"}
                aria-current={index === stepIndex ? "step" : undefined}
                aria-label={`Step ${index + 1}: ${title}${index === stepIndex ? ", current" : index < stepIndex ? ", complete" : ""}`}
              >
                <span className="setup-progress__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="setup-progress__label" aria-hidden="true">
                  {title === "Oracle Object Storage" ? "Storage" : title === "Administrator" ? "Admin" : title}
                </span>
              </li>
            ))}
          </ol>
        </nav>

        <form className="mt-10" onSubmit={submit}>
          {isReview ? (
            <section>
              <h3 className="text-2xl font-semibold">Review your setup</h3>
              <p className="mt-2 text-sm text-steel-700">
                Photoshots will test each connection, create the administrator, and save the configuration.
              </p>
              <dl className="mt-6 divide-y divide-steel-300 rounded-lg border border-steel-300 px-4">
                {steps.map((step, index) => (
                  <div key={step.title} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <div>
                      <dt className="font-medium">{step.title}</dt>
                      <dd className="mt-1 break-all text-steel-700">
                        {index === 0 ? "Code entered" :
                          index === 1 ? values.MONGODB_DATABASE || "Database from URI" :
                          index === 2 ? values.ORACLE_MEDIA_BUCKET_NAME :
                          index === 3 ? values.RESEND_FROM_EMAIL || "Skipped — share invitation links manually" : values.adminEmail}
                      </dd>
                    </div>
                    <button type="button" className="font-semibold text-steel-800 hover:underline" onClick={() => setStepIndex(index)}>
                      Edit
                    </button>
                  </div>
                ))}
              </dl>
            </section>
          ) : (
            <fieldset className="space-y-5">
              <legend className="text-2xl font-semibold">{steps[stepIndex].title}</legend>
              <p className="text-sm leading-6 text-steel-700">{steps[stepIndex].description}</p>
              {steps[stepIndex].fields.map(([name, label, placeholder]) => (
                <label key={name} className="block text-sm font-medium">
                  <span>{label}</span>
                  <input
                    className="mt-2 block h-11 w-full rounded-lg border border-steel-600 bg-white px-3 font-normal text-steel-900 placeholder:text-steel-700 focus:border-steel-900 focus:ring-2 focus:ring-steel-300"
                    name={name}
                    type={secretFields.has(name) ? "password" : name === "adminEmail" ? "email" : "text"}
                    value={values[name] || ""}
                    placeholder={placeholder}
                    required={!optionalFields.has(name)}
                    minLength={name === "adminPassword" ? 8 : name === "setupToken" ? 64 : undefined}
                    maxLength={name === "setupToken" ? 64 : undefined}
                    pattern={name === "setupToken" ? "[0-9a-f]{64}" : undefined}
                    onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
                    autoComplete="off"
                  />
                </label>
              ))}
            </fieldset>
          )}

          {error && <p role="alert" className="mt-6 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mt-8 flex items-center justify-between gap-4 border-t border-steel-300 pt-6">
            <button
              type="button"
              className="setup-button setup-button--secondary"
              disabled={stepIndex === 0 || busy}
              onClick={() => { setError(""); setStepIndex((current) => current - 1); }}
            >
              Back
            </button>
            <button type="submit" disabled={busy} className="setup-button setup-button--primary">
              {busy
                ? "Testing connections…"
                : isReview
                ? "Test connections and finish"
                : stepIndex === 3 && !values.RESEND_API_KEY?.trim() && !values.RESEND_FROM_EMAIL?.trim()
                ? "Skip email for now"
                : "Continue"}
            </button>
          </div>
        </form>
      </div>
      </div>
    </main>
  );
}
