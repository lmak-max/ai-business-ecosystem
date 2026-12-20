import { buttonClasses } from "@abe/ui";
import { getSessionUser } from "@abe/supabase-auth/server";
import { BarChart3, FlaskConical, ShieldCheck, Users } from "lucide-react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/logo";

const pillars = [
  {
    icon: <FlaskConical className="size-5" />,
    title: "Develop the idea",
    text: "A guided workspace takes an idea from a sentence to a structured venture brief, with every version kept.",
  },
  {
    icon: <BarChart3 className="size-5" />,
    title: "Test the numbers",
    text: "Financial models with clear separation between your inputs, sourced figures and assumptions. Coming soon.",
  },
  {
    icon: <Users className="size-5" />,
    title: "Face a tough board",
    text: "Specialist AI advisers who challenge weak assumptions instead of agreeing with you. Coming soon.",
  },
  {
    icon: <ShieldCheck className="size-5" />,
    title: "Keep it confidential",
    text: "Your ventures are private to your workspace, protected by access rules in the database itself.",
  },
];

export default async function LandingPage() {
  if (await getSessionUser()) redirect("/dashboard");
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/sign-in" className={buttonClasses("ghost")}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonClasses("primary")}>
            Get started
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-6">
        <section className="py-20 sm:py-28">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
            Build smarter. Launch stronger.
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Turn business ideas into launch-ready ventures.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-fg-muted">
            VentureLab is a business development workspace for founders, consultants and investors.
            Shape an idea, test whether it makes commercial sense, and see what has to happen before
            launch.
          </p>
          <div className="mt-8 flex gap-3">
            <Link href="/sign-up" className={buttonClasses("primary")}>
              Create a free account
            </Link>
            <Link href="/sign-in" className={buttonClasses("secondary")}>
              Sign in
            </Link>
          </div>
        </section>
        <section aria-label="What VentureLab does" className="grid gap-4 pb-24 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <div key={p.title} className="rounded-lg border border-border bg-surface p-5">
              <div className="text-accent">{p.icon}</div>
              <h2 className="mt-3 font-medium">{p.title}</h2>
              <p className="mt-1.5 text-sm text-fg-muted">{p.text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
