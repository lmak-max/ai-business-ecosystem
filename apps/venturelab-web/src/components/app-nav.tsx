"use client";

import { cn } from "@abe/ui";
import {
  BarChart3,
  FileText,
  FlaskConical,
  Gauge,
  Layers,
  Menu,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "./logo";

type NavItem = { href: string; label: string; icon: ReactNode };

const primary: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: <Gauge className="size-4" /> },
  { href: "/ventures", label: "My Ventures", icon: <Layers className="size-4" /> },
  { href: "/studio", label: "Venture Studio", icon: <FlaskConical className="size-4" /> },
];

// Shown so people can see where the product is going. Not links: not built yet.
const upcoming: { label: string; milestone: string; icon: ReactNode }[] = [
  { label: "Financial Lab", milestone: "Milestone 4", icon: <BarChart3 className="size-4" /> },
  { label: "Research Centre", milestone: "Milestone 5", icon: <Search className="size-4" /> },
  { label: "AI Venture Board", milestone: "Milestone 6", icon: <Users className="size-4" /> },
  { label: "Business Reports", milestone: "Milestone 7", icon: <FileText className="size-4" /> },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ pathname }: { pathname: string }) {
  const link = (item: NavItem) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={isActive(pathname, item.href) ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
        "focus-visible:outline-2 focus-visible:outline-accent",
        isActive(pathname, item.href)
          ? "bg-accent/12 font-medium text-fg"
          : "text-fg-muted hover:bg-surface-raised hover:text-fg",
      )}
    >
      <span className={isActive(pathname, item.href) ? "text-accent" : undefined}>{item.icon}</span>
      {item.label}
    </Link>
  );

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-6 px-3">
      <div className="flex flex-col gap-0.5">{primary.map(link)}</div>
      <div>
        <p className="mb-1.5 flex items-center gap-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <Sparkles className="size-3" aria-hidden="true" /> Coming later
        </p>
        <ul className="flex flex-col gap-0.5">
          {upcoming.map((item) => (
            <li
              key={item.label}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg-subtle"
              title={`Planned for ${item.milestone}`}
            >
              {item.icon}
              <span className="flex-1">{item.label}</span>
              <span className="text-[10px] uppercase tracking-wide">{item.milestone.replace("Milestone ", "M")}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto pb-4">{link({ href: "/settings", label: "Settings", icon: <Settings className="size-4" /> })}</div>
    </nav>
  );
}

/** Fixed sidebar on large screens. */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-surface lg:flex">
      <div className="flex h-14 items-center px-5">
        <Logo href="/dashboard" />
      </div>
      <NavLinks pathname={pathname} />
    </aside>
  );
}

/** Menu button and drawer on small screens. */
export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="rounded-md p-2 text-fg-muted hover:bg-surface-raised hover:text-fg lg:hidden"
        aria-label="Open menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu className="size-5" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-surface">
            <div className="flex h-14 items-center justify-between px-5">
              <Logo href="/dashboard" />
              <button
                type="button"
                className="rounded-md p-2 text-fg-muted hover:text-fg"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
              >
                <X className="size-5" />
              </button>
            </div>
            <NavLinks pathname={pathname} />
          </div>
        </div>
      ) : null}
    </>
  );
}
