import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-accent">
      <span
        aria-hidden="true"
        className="grid size-7 place-items-center rounded-md bg-accent text-[13px] font-bold text-accent-fg"
      >
        V
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-fg">VentureLab</span>
    </Link>
  );
}
