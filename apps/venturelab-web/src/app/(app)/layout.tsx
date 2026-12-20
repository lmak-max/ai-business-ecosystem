import { getSessionUser } from "@abe/supabase-auth/server";
import { redirect } from "next/navigation";
import { MobileNav, Sidebar } from "@/components/app-nav";
import { SetupNotice } from "@/components/setup-notice";
import { UserMenu } from "@/components/user-menu";
import { missingConfiguration } from "@/lib/env";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const missing = missingConfiguration();
  if (missing.length > 0) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <SetupNotice missing={missing} />
      </main>
    );
  }

  // The proxy already redirects signed-out visitors; this check does not rely on it.
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-canvas/85 px-4 backdrop-blur sm:px-6">
          <div className="lg:hidden">
            <MobileNav />
          </div>
          <div className="ml-auto">
            <UserMenu email={user.email} />
          </div>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
