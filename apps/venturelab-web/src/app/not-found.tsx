import { buttonClasses } from "@abe/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium text-accent">404</p>
      <h1 className="mt-2 text-2xl font-semibold">We couldn&rsquo;t find that</h1>
      <p className="mt-2 max-w-md text-sm text-fg-muted">
        It may have been deleted, or you may not have access to it.
      </p>
      <Link href="/dashboard" className={`${buttonClasses("secondary")} mt-6`}>
        Go to the dashboard
      </Link>
    </main>
  );
}
