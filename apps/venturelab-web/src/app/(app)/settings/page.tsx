import { Badge, Card, CardHeader } from "@abe/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { apiClient, unwrap } from "@/lib/api/client";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const api = await apiClient();
  const me = unwrap(await api.GET("/v1/me"));
  return (
    <>
      <PageHeader title="Settings" description="Your account and workspaces." />
      <div className="grid max-w-3xl gap-6">
        <Card>
          <CardHeader title="Account" />
          <dl className="grid grid-cols-[10rem_1fr] gap-y-3 text-sm">
            <dt className="text-fg-subtle">Name</dt>
            <dd>{me.full_name ?? "Not set"}</dd>
            <dt className="text-fg-subtle">Email</dt>
            <dd>{me.email}</dd>
            <dt className="text-fg-subtle">Default currency</dt>
            <dd>{me.default_currency}</dd>
            <dt className="text-fg-subtle">Password</dt>
            <dd>
              <Link href="/reset-password" className="text-accent hover:text-accent-hover">
                Change password
              </Link>
            </dd>
          </dl>
        </Card>
        <Card>
          <CardHeader
            title="Workspaces"
            description="Ventures belong to a workspace. Team workspaces and invitations come in a later milestone."
          />
          <ul className="divide-y divide-border">
            {me.organizations.map((org) => (
              <li key={org.id} className="flex items-center justify-between py-3 text-sm">
                <span>{org.name}</span>
                <span className="flex gap-2">
                  {org.is_personal ? <Badge>Personal</Badge> : null}
                  <Badge tone="accent">{org.role}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
