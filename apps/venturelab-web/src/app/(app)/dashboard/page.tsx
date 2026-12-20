import { Alert, buttonClasses, Card, CardHeader, EmptyState, StatTile } from "@abe/ui";
import { ArrowRight, CheckCircle2, Clock, FilePen, Lightbulb, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { apiClient, unwrap } from "@/lib/api/client";
import { formatRelative } from "@/lib/format";
import { labelFor, STAGES } from "@/lib/options";

export const metadata: Metadata = { title: "Dashboard" };

const activityIcon = {
  venture_created: <Plus className="size-4" />,
  brief_saved: <FilePen className="size-4" />,
  task_completed: <CheckCircle2 className="size-4" />,
} as const;

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const params = await searchParams;
  const api = await apiClient();
  const [dashboard, me] = await Promise.all([
    api.GET("/v1/dashboard").then(unwrap),
    api.GET("/v1/me").then(unwrap),
  ]);
  const firstName = me.full_name?.split(" ")[0];

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Welcome to VentureLab"}
        description="An overview of your business development work."
        actions={
          <Link href="/ventures/new" className={buttonClasses("primary")}>
            <Plus className="size-4" aria-hidden="true" /> New venture
          </Link>
        }
      />
      {params.password === "updated" ? (
        <div className="mb-6">
          <Alert tone="success">Your password has been updated.</Alert>
        </div>
      ) : null}

      <section aria-label="Summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Total ventures" value={dashboard.total_ventures} />
        <StatTile
          label="In development"
          value={dashboard.ventures_in_development}
          hint="Active, before the growth stage"
        />
        <StatTile
          label="Pending tasks"
          value={dashboard.open_tasks}
          hint={dashboard.overdue_tasks > 0 ? `${dashboard.overdue_tasks} overdue` : "None overdue"}
        />
        <StatTile
          label="Completed assessments"
          value={dashboard.completed_assessments ?? "–"}
          hint="Arrives with the AI Venture Board"
        />
      </section>

      {dashboard.total_ventures === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Lightbulb className="size-8" />}
          title="Start with an idea"
          description="Create a venture to describe the problem, your customers and how you'll make money. VentureLab will guide you from there."
          action={
            <Link href="/ventures/new" className={buttonClasses("primary")}>
              Create your first venture
            </Link>
          }
        />
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader
              title="Recommended next steps"
              description="Based on what each venture's brief is still missing."
            />
            {dashboard.next_steps.length === 0 ? (
              <p className="text-sm text-fg-muted">
                Every active venture has a complete brief. Keep refining it in the Venture Studio.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {dashboard.next_steps.map((step) => (
                  <li key={step.venture_id}>
                    <Link
                      href={`/ventures/${step.venture_id}?tab=brief`}
                      className="group flex items-center gap-4 py-3"
                    >
                      <div className="flex-1">
                        <p className="text-sm font-medium text-fg">
                          {step.action}{" "}
                          <span className="font-normal text-fg-muted">for {step.venture_name}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-fg-subtle">{step.reason}</p>
                      </div>
                      <ArrowRight className="size-4 text-fg-subtle group-hover:text-accent" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Recent activity" />
            {dashboard.recent_activity.length === 0 ? (
              <p className="text-sm text-fg-muted">Nothing yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {dashboard.recent_activity.map((item, i) => (
                  <li key={`${item.kind}-${item.venture_id}-${i}`} className="flex gap-3">
                    <span className="mt-0.5 text-fg-subtle" aria-hidden="true">
                      {activityIcon[item.kind as keyof typeof activityIcon] ?? <Clock className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-fg">
                        <Link href={`/ventures/${item.venture_id}`} className="font-medium hover:text-accent">
                          {item.venture_name}
                        </Link>
                        <span className="text-fg-muted"> · {item.detail}</span>
                      </p>
                      <p className="text-xs text-fg-subtle">{formatRelative(item.at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader title="Ventures by stage" />
            <dl className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {STAGES.map((s) => (
                <div key={s.value} className="rounded-md bg-surface-raised px-3 py-2">
                  <dt className="text-xs text-fg-subtle">{labelFor(STAGES, s.value)}</dt>
                  <dd className="text-lg font-semibold tabular-nums">
                    {dashboard.ventures_by_stage[s.value] ?? 0}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Important findings" />
            <p className="text-sm text-fg-muted">
              Findings will appear here once the AI Venture Board can assess your ventures
              (Milestone 6). Nothing is generated yet.
            </p>
          </Card>
        </div>
      )}
    </>
  );
}
