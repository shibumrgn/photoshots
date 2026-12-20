import { getMissingConfiguration } from "@/server/config";

export const dynamic = "force-dynamic";

export default function ConfigurationPage() {
  const missing = getMissingConfiguration();
  return (
    <main className="min-h-screen bg-steel-100 px-5 py-16 text-steel-900 sm:px-8">
      <section className="mx-auto max-w-xl rounded-xl border border-steel-300 bg-white p-8">
        <p className="text-sm font-semibold text-steel-700">Photoshots</p>
        <h1 className="mt-3 text-3xl font-semibold">Server configuration needed</h1>
        <p className="mt-4 text-sm leading-6 text-steel-700">
          Add the missing environment variables on the server, then restart or redeploy the app.
          Keep their values private.
        </p>
        <h2 className="mt-8 text-sm font-semibold">Missing settings</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-steel-700">
          {missing.map((name) => <li key={name}><code>{name}</code></li>)}
        </ul>
      </section>
    </main>
  );
}
