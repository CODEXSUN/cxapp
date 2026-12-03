import { ClipboardList, FileCheck2, FlaskConical, PackageCheck, Send } from "lucide-react";
import { Card } from "@cxapp/ui/components/card";

const stages = [
  {
    title: "Sample receipt",
    icon: PackageCheck,
    description:
      "Identify each fabric, yarn, or garment sample by client, lot, and sample reference. Record its condition on arrival."
  },
  {
    title: "Test requests",
    icon: ClipboardList,
    description:
      "Link the sample to the requested tests, methods, acceptance criteria, and reporting deadline."
  },
  {
    title: "Results review",
    icon: FileCheck2,
    description:
      "Review measurements, units, and observations against the requested method. Resolve discrepancies before approving results."
  },
  {
    title: "Report delivery",
    icon: Send,
    description:
      "Issue the approved report to the client with the sample reference, test methods, and reviewed results."
  }
] as const;

export function TexlabsOverviewWorkspace() {
  return (
    <section className="space-y-5">
      <header className="flex items-start gap-4 rounded-md border bg-card p-5 shadow-sm md:p-6">
        <span className="grid size-14 shrink-0 place-items-center rounded-md bg-teal-700 text-white">
          <FlaskConical className="size-7" />
        </span>
        <div>
          <p className="text-sm font-semibold uppercase text-muted-foreground">Texlabs</p>
          <h1 className="mt-1 text-3xl font-semibold">Textile testing overview</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Follow a textile sample from receipt to delivery of its approved test report.
          </p>
        </div>
      </header>
      <ol aria-label="Textile testing workflow" className="grid gap-4 md:grid-cols-2">
        {stages.map(({ title, icon: Icon, description }) => (
          <li key={title}>
            <Card className="h-full gap-3 p-5">
              <Icon aria-hidden="true" className="size-5 text-teal-700" />
              <h2 className="font-semibold">{title}</h2>
              <p className="text-sm leading-6 text-muted-foreground">{description}</p>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}
