import { Logo } from "@/components/logo";
import { SetupNotice } from "@/components/setup-notice";
import { missingConfiguration } from "@/lib/env";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  const missing = missingConfiguration();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        {missing.length > 0 ? (
          <div className="mb-6">
            <SetupNotice missing={missing} />
          </div>
        ) : null}
        <div className="rounded-xl border border-border bg-surface p-6 shadow-2xl shadow-black/30">
          {children}
        </div>
      </div>
    </div>
  );
}
