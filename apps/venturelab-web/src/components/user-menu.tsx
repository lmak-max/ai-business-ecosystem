import { LogOut } from "lucide-react";

export function UserMenu({ email }: { email: string | null }) {
  const initial = (email ?? "?").charAt(0).toUpperCase();
  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-sm text-fg-muted sm:inline">{email}</span>
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-full bg-surface-raised text-xs font-semibold text-fg"
      >
        {initial}
      </span>
      <form action="/auth/sign-out" method="post">
        <button
          type="submit"
          className="rounded-md p-2 text-fg-muted hover:bg-surface-raised hover:text-fg"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}
