import { Alert, Card, CardHeader } from "@abe/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { CompletenessBar, StageBadge, StatusBadge } from "@/components/venture-badges";
import { apiClient, unwrap } from "@/lib/api/client";
import { formatDate, formatMoney } from "@/lib/format";
import { BRIEF_SECTIONS } from "@/lib/options";
import { saveBrief, updateVenture } from "../actions";
import { BriefEditor } from "./brief-editor";
import { DeleteVenture } from "./delete-venture";
import { DetailsEditor } from "./details-editor";
import { TaskPanel } from "./task-panel";

export const metadata: Metadata = { title: "Venture" };

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "brief", label: "Brief" },
  { value: "tasks", label: "Tasks" },
  { value: "history", label: "History" },
  { value: "settings", label: "Details" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export default async function VenturePage({ params, searchParams }: PageProps<"/ventures/[ventureId]">) {
  const { ventureId } = await params;
  const query = await searchParams;
  const tab: Tab = TABS.find((t) => t.value === query.tab)?.value ?? "overview";

  const api = await apiClient();
  const path = { params: { path: { venture_id: ventureId } } };
  const [venture, tasks, briefs] = await Promise.all([
    api.GET("/v1/ventures/{venture_id}", path).then(unwrap),
    api.GET("/v1/ventures/{venture_id}/tasks", path).then(unwrap),
    tab === "history"
      ? api.GET("/v1/ventures/{venture_id}/briefs", path).then(unwrap)
      : Promise.resolve([]),
  ]);
  const brief = venture.current_brief;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/ventures" className="hover:text-fg">
            My Ventures
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            {venture.name}
            <StageBadge stage={venture.stage} />
            <StatusBadge status={venture.status} />
          </span>
        }
        description={venture.tagline ?? undefined}
      />
      {query.created ? (
        <div className="mb-6">
          <Alert tone="success" title="Venture created">
            Next, complete the brief. It is what every later analysis will read.
          </Alert>
        </div>
      ) : null}
      {!venture.can_edit ? (
        <div className="mb-6">
          <Alert tone="accent">You can view this venture but not change it.</Alert>
        </div>
      ) : null}

      <nav aria-label="Venture sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value === "overview" ? `/ventures/${ventureId}` : `/ventures/${ventureId}?tab=${t.value}`}
            aria-current={tab === t.value ? "page" : undefined}
            className={
              tab === t.value
                ? "-mb-px border-b-2 border-accent px-3 py-2 text-sm font-medium text-fg"
                : "-mb-px border-b-2 border-transparent px-3 py-2 text-sm text-fg-muted hover:text-fg"
            }
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "overview" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="The idea"
              description={brief ? `Brief version ${brief.version}, saved ${formatDate(brief.created_at)}` : "No brief yet"}
              action={
                venture.can_edit ? (
                  <Link href={`/ventures/${ventureId}?tab=brief`} className="text-sm text-accent hover:text-accent-hover">
                    {brief ? "Edit brief" : "Write brief"}
                  </Link>
                ) : undefined
              }
            />
            <div className="mb-5">
              <CompletenessBar value={venture.brief_completeness} />
            </div>
            <dl className="flex flex-col gap-4">
              {BRIEF_SECTIONS.slice(0, 5).map((s) => (
                <div key={s.name}>
                  <dt className="text-xs font-medium uppercase tracking-wide text-fg-subtle">{s.label}</dt>
                  <dd className="mt-1 whitespace-pre-line text-sm text-fg">
                    {brief?.[s.name] ?? <span className="text-fg-subtle">Not written yet</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader title="Key facts" />
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <dt className="text-fg-subtle">Industry</dt>
                <dd>{venture.industry ?? "Not set"}</dd>
                <dt className="text-fg-subtle">Main market</dt>
                <dd>{venture.country_code ?? "Not set"}</dd>
                <dt className="text-fg-subtle">Currency</dt>
                <dd>{venture.currency_code}</dd>
                <dt className="text-fg-subtle">Startup capital</dt>
                <dd>{formatMoney(venture.startup_capital, venture.currency_code)}</dd>
                <dt className="text-fg-subtle">Created</dt>
                <dd>{formatDate(venture.created_at)}</dd>
              </dl>
            </Card>
            <Card>
              <CardHeader
                title="Open tasks"
                action={
                  <Link href={`/ventures/${ventureId}?tab=tasks`} className="text-sm text-accent hover:text-accent-hover">
                    View all
                  </Link>
                }
              />
              {venture.open_tasks === 0 ? (
                <p className="text-sm text-fg-muted">No open tasks.</p>
              ) : (
                <ul className="flex flex-col gap-2 text-sm">
                  {tasks
                    .filter((t) => !["done", "cancelled"].includes(t.status))
                    .slice(0, 5)
                    .map((t) => (
                      <li key={t.id} className="truncate">
                        {t.title}
                      </li>
                    ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "brief" ? (
        <BriefEditor
          action={saveBrief.bind(null, ventureId)}
          brief={brief}
          canEdit={venture.can_edit}
        />
      ) : null}

      {tab === "tasks" ? (
        <TaskPanel ventureId={ventureId} tasks={tasks} canEdit={venture.can_edit} />
      ) : null}

      {tab === "history" ? (
        <Card>
          <CardHeader
            title="Brief history"
            description="Every saved version is kept, so you can see how the idea evolved."
          />
          {briefs.length === 0 ? (
            <p className="text-sm text-fg-muted">No brief saved yet.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {briefs.map((b) => (
                <li key={b.id}>
                  <details className="group rounded-md border border-border bg-surface-raised/40 px-4 py-3">
                    <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm">
                      <span className="font-medium">
                        Version {b.version}
                        {b.version === brief?.version ? <span className="ml-2 text-xs text-accent">Current</span> : null}
                      </span>
                      <span className="text-xs text-fg-subtle">
                        {b.change_note ? `${b.change_note} · ` : ""}
                        {formatDate(b.created_at)}
                      </span>
                    </summary>
                    <dl className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
                      {BRIEF_SECTIONS.filter((s) => b[s.name]).map((s) => (
                        <div key={s.name}>
                          <dt className="text-xs uppercase tracking-wide text-fg-subtle">{s.label}</dt>
                          <dd className="mt-1 whitespace-pre-line text-sm">{b[s.name]}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </Card>
      ) : null}

      {tab === "settings" ? (
        <div className="flex flex-col gap-6">
          <DetailsEditor
            action={updateVenture.bind(null, ventureId)}
            canEdit={venture.can_edit}
            defaults={{
              name: venture.name,
              tagline: venture.tagline,
              description: venture.description,
              industry: venture.industry,
              country_code: venture.country_code,
              currency_code: venture.currency_code,
              startup_capital: venture.startup_capital,
              stage: venture.stage,
              status: venture.status,
            }}
          />
          {venture.can_delete ? <DeleteVenture ventureId={ventureId} name={venture.name} /> : null}
        </div>
      ) : null}
    </>
  );
}
