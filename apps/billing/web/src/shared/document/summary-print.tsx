import "./summary-print.css";
import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@cxapp/ui/components/button";
import { WorkspacePrintSheet } from "@cxapp/ui/workspace/print";
import { WorkspaceRowActions } from "@cxapp/ui/workspace/row-actions";
import { BillingDocumentHeader } from "../../modules/settings";

export function SummaryPrintActions({ onPrint, title }: { onPrint: (() => void) | undefined; title: string }) {
  const icon = <Printer className="size-4" />;
  return (
    <>
      <Button disabled={!onPrint} onClick={onPrint} type="button">
        {icon}
        Print
      </Button>
      {onPrint && (
        <WorkspaceRowActions
          actions={[{ id: "print", icon, label: "Print", onSelect: onPrint }]}
          title={title}
        />
      )}
    </>
  );
}

type BalanceRow = {
  id: number;
  name: string;
  code: string;
  debit: number;
  credit: number;
  balance: number;
};

type SummaryPrintData = {
  companyName: string;
  financialYearName: string;
  entries: BalanceRow[];
  search: string;
};

export function useSummaryPrint() {
  const [printData, setPrintData] = useState<SummaryPrintData>();
  function printReport(report: SummaryPrintData) {
    setPrintData(report);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
  }
  return { printData, printReport };
}

export function SummaryPrintSheet({
  party,
  report,
  formatMoney
}: {
  party: "Customer" | "Supplier";
  report: SummaryPrintData;
  formatMoney: (value: number) => string;
}) {
  const amounts = ["debit", "credit", "balance"] as const;
  return (
    <section className="billing-print-area hidden print:block">
      <WorkspacePrintSheet className="billing-print-document billing-summary-print">
        <BillingDocumentHeader
          documentTitle={`${party} Summary`}
          documentMeta={`${report.companyName} · ${report.financialYearName}`}
        />
        {report.search && <p className="my-2">{party} or code: {report.search}</p>}
        <table className="w-full border-collapse text-left [&_td]:border-b [&_td]:p-1.5 [&_th]:border-b [&_th]:p-1.5 [&_tr]:break-inside-avoid">
          <thead>
            <tr>
              <th>{party}</th>
              <th>Code</th>
              {amounts.map((key) => <th className="text-right capitalize" key={key}>{key}</th>)}
            </tr>
          </thead>
          <tbody>
            {report.entries.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.name}</td>
                <td>{entry.code || "-"}</td>
                {amounts.map((key) => <td className="text-right" key={key}>{formatMoney(entry[key])}</td>)}
              </tr>
            ))}
            {!report.entries.length && (
              <tr><td colSpan={5}>No {party.toLowerCase()} outstanding balances found.</td></tr>
            )}
            <tr className="font-semibold summary-total">
              <th colSpan={2} scope="row">Total</th>
              {amounts.map((key) => (
                <td className="text-right" key={key}>
                  {formatMoney(report.entries.reduce((sum, entry) => sum + entry[key], 0))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </WorkspacePrintSheet>
    </section>
  );
}
