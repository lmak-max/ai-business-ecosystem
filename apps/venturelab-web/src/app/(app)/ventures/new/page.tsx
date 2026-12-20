import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { NewVentureForm } from "./new-venture-form";

export const metadata: Metadata = { title: "New venture" };

export default function NewVenturePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="New venture"
        description="Start with what you know. A venture can begin as a one-line idea."
      />
      <NewVentureForm />
    </div>
  );
}
