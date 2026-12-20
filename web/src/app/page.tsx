import Image from "next/image";
import Link from "next/link";
import AuthStatus from "@/components/auth/AuthStatus";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { getCurrentUser } from "@/server/auth";

type HomeProps = { searchParams?: Promise<{ section?: string }> };

const getDashboardSection = (section: string | undefined, role: "user" | "admin") => {
  if (section === "account") return "account";
  if (section === "admin" && role === "admin") return "admin";
  return "media";
};

export default async function Home({ searchParams }: HomeProps) {
  const query = await searchParams;
  const user = await getCurrentUser();
  if (user) {
    return <DashboardShell user={user} section={getDashboardSection(query?.section, user.role)} />;
  }

  return (
    <main className="min-h-screen bg-steel-100 text-steel-900">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <header className="flex min-h-20 items-center justify-between gap-4 border-b border-steel-300">
          <Link href="/" className="text-xl font-semibold tracking-tight">Photoshots</Link>
          <div className="flex items-center gap-3">
            <Link href="/editor" className="hidden text-sm font-semibold text-steel-900 underline-offset-4 hover:underline sm:inline">Open editor</Link>
            <AuthStatus />
          </div>
        </header>

        <section className="grid items-center gap-10 py-12 lg:min-h-[650px] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-16 lg:py-16">
          <div className="max-w-xl">
            <h1 className="editorial max-w-[11ch] text-5xl leading-[1.07] tracking-tight sm:text-6xl lg:text-[72px]">
              Make room for the image.
            </h1>
            <p className="mt-8 max-w-md text-base leading-7 text-steel-700">
              A focused workspace for local photo adjustments, RAW-friendly previews, comparison, and PNG export.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/editor" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-steel-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-steel-800">
                Open editor
              </Link>
              <Link href="/login" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-steel-600 bg-white px-6 text-sm font-semibold text-steel-900 transition-colors hover:bg-steel-200">
                Go to your library
              </Link>
            </div>
          </div>
          <figure className="min-w-0">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#202020] lg:aspect-[5/4]">
              <Image
                src="/landscape-sample.png"
                alt="Illustrative coastal landscape photograph"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover"
              />
            </div>
            <figcaption className="mt-3 text-xs text-steel-700">Illustrative photograph generated for Photoshots.</figcaption>
          </figure>
        </section>

        <section className="grid gap-6 border-t border-steel-300 py-8 text-sm text-steel-700 sm:grid-cols-3">
          <p><strong className="block text-steel-900">Work locally</strong> Adjust images in the browser.</p>
          <p><strong className="block text-steel-900">See more formats</strong> Preview HEIC and Sony ARW files.</p>
          <p><strong className="block text-steel-900">Keep control</strong> Compare with the original and export a PNG.</p>
        </section>
      </div>
    </main>
  );
}
