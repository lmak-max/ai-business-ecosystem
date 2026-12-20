import { Alert, buttonClasses, Card, EmptyState } from "@abe/ui";
import { Layers, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { CompletenessBar, StageBadge, StatusBadge } from "@/components/venture-badges";
import { apiClient, unwrap } from "@/lib/api/client";
import { formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "My Ventures" };

const FILTERS = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All" },
] as const;

export default async function VenturesPage({ searchParams }: PageProps<"/ventures">) {
  const params = await searchParams;
  const filter = FILTERS.find((f) => f.value === params.status)?.value ?? "active";
  const api = await apiClient();
  const ventures = unwrap(
    await api.GET("/v1/ventures", {
      params: { query: filter === "all" ? {} : { status: filter } },
    }),
  );

  const newButton = (
    <Link href="/ventures/new" className={buttonClasses("primary")}>
      <Plus className="size-4" aria-hidden="true" /> New venture
    </Link>
  );

  return (
    <>
      <PageHeader
        title="My Ventures"
        description="Every business idea you're developing, each with its own workspace and history."
        actions={newButton}
      />
      {params.deleted ? (
        <div className="mb-6">
          <Alert tone="success">Venture deleted.</Alert>
        </div>
      ) : null}

      <nav aria-label="Filter ventures" className="mb-5 flex gap-1">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value === "active" ? "/ventures" : `/ventures?status=${f.value}`}
            aria-current={filter === f.value ? "page" : undefined}
            className={
              filter === f.value
                ? "rounded-md bg-surface-raised px-3 py-1.5 text-sm font-medium text-fg"
                : "rounded-md px-3 py-1.5 text-sm text-fg-muted hover:text-fg"
            }
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {ventures.length === 0 ? (
        <EmptyState
          icon={<Layers className="size-8" />}
          title={filter === "active" ? "No ventures yet" : "Nothing here"}
          description={
            filter === "active"
              ? "Create your first venture to start shaping an idea into a structured business opportunity."
              : "No ventures match this filter."
          }
          action={filter === "active" ? newButton : undefined}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {ventures.map((v) => (
            <li key={v.id}>
              <Link
                href={`/ventures/${v.id}`}
                className="block rounded-lg focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Card className="h-full transition-colors hover:border-fg-subtle">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-medium text-fg">{v.name}</h2>
                    <div className="flex shrink-0 gap-1.5">
                      <StatusBadge status={v.status} />
                      <StageBadge stage={v.stage} />
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 min-h-10 text-sm text-fg-muted">
                    {v.tagline ?? "No summary yet."}
                  </p>
                  <div className="mt-4">
                    <CompletenessBar value={v.brief_completeness} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-subtle">
                    {v.industry ? <span>{v.industry}</span> : null}
                    {v.country_code ? <span>{v.country_code}</span> : null}
                    <span>
                      {v.open_tasks} open {v.open_tasks === 1 ? "task" : "tasks"}
                    </span>
                    <span>Updated {formatRelative(v.updated_at)}</span>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
