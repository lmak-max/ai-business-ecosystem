import { Badge, buttonClasses, Card, EmptyState } from "@abe/ui";
import { FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { CompletenessBar } from "@/components/venture-badges";
import { apiClient, unwrap } from "@/lib/api/client";

export const metadata: Metadata = { title: "Venture Studio" };

// The guided modules planned for the Studio. Only the brief exists today;
// the rest are listed so the plan is visible, and are clearly not available.
const MODULES = [
  { name: "Venture brief", description: "Problem, customers, solution, value and revenue model.", available: true },
  { name: "Business idea evaluation", description: "Test the idea against what makes ventures work.", milestone: "Milestone 2" },
  { name: "Value proposition", description: "Customer jobs, pains and gains, matched to your offer.", milestone: "Milestone 2" },
  { name: "Customer segmentation", description: "Who to serve first, and why.", milestone: "Milestone 2" },
  { name: "Business model", description: "How the parts of the business fit and make money.", milestone: "Milestone 2" },
  { name: "SWOT and PESTEL", description: "Strengths, weaknesses and the outside forces at play.", milestone: "Milestone 2" },
  { name: "Risk assessment and launch plan", description: "What could go wrong, and the path to launch.", milestone: "Milestone 2" },
] as const;

export default async function StudioPage() {
  const api = await apiClient();
  const ventures = unwrap(await api.GET("/v1/ventures", { params: { query: { status: "active" } } }));

  return (
    <>
      <PageHeader
        title="Venture Studio"
        description="The guided workspace for developing an idea step by step. Choose a venture to work on."
      />

      {ventures.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="size-8" />}
          title="Create a venture to use the Studio"
          action={
            <Link href="/ventures/new" className={buttonClasses("primary")}>
              New venture
            </Link>
          }
        />
      ) : (
        <section aria-labelledby="choose" className="mb-10">
          <h2 id="choose" className="mb-3 text-sm font-semibold text-fg">
            Your active ventures
          </h2>
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {ventures.map((v) => (
              <li key={v.id}>
                <Link href={`/ventures/${v.id}?tab=brief`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-accent">
                  <Card className="p-4 transition-colors hover:border-fg-subtle">
                    <p className="font-medium">{v.name}</p>
                    <div className="mt-3">
                      <CompletenessBar value={v.brief_completeness} />
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="modules">
        <h2 id="modules" className="mb-3 text-sm font-semibold text-fg">
          Studio modules
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {MODULES.map((m) => (
            <li key={m.name}>
              <Card className={"available" in m ? "p-4" : "p-4 opacity-70"}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium">{m.name}</p>
                  {"available" in m ? (
                    <Badge tone="success">Available</Badge>
                  ) : (
                    <Badge>Planned · {m.milestone}</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-fg-muted">{m.description}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
