import "../../shared/document/billing-paper.css";
import { classificationHeading } from "../../shared/classification-code";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WorkspacePrintSheet } from "@cxapp/ui/workspace/print";
import { ArrowLeft, Printer, RefreshCw } from "lucide-react";
import { Button } from "@cxapp/ui/components/button";
import { GlobalLoader } from "@cxapp/ui/components/global-loader";
import { Card, CardContent, CardHeader, CardTitle } from "@cxapp/ui/components/card";
import { WorkspacePage } from "@cxapp/ui/workspace/page";
import { PageTitle } from "../../shared/document/PageTitle";
import {
  getBillingPrintDummyLineCount,
  paginateBillingPrintItems
} from "../../shared/document/print-pagination";
import {
  BillingCompanyName,
  BillingDocumentHeader,
  resolveBillingPrintAddresses,
  resolveBillingPrintTerms,
  useBillingSettings
} from "../settings";
import { useExportSaleRecord } from "./export-sales.hooks";
import {
  formatDate,
  formatMoney,
  listExportSaleLocations,
  type ExportSaleLocationRecord
} from "./export-sales.services";
import type { ExportSale } from "./export-sales.types";

export type ExportSalePrintCopy = "duplicate" | "office-copy" | "original";

export function ExportSalesPrintRoutePage() {
  const search = new URLSearchParams(window.location.search);
  const exportSaleId = search.get("id");
  const autoPrint = search.get("autoprint") === "1";
  const exportSaleQuery = useExportSaleRecord(exportSaleId, true);
  const settingsQuery = useBillingSettings();
  const autoPrintTriggered = useRef(false);
  const [printCopies, setPrintCopies] = useState<readonly ExportSalePrintCopy[]>(["original"]);
  const exportSale = exportSaleQuery.data;

  useEffect(() => {
    if (!autoPrint || !exportSale || settingsQuery.isLoading || autoPrintTriggered.current) return;
    const closeAfterPrint = () => window.close();
    window.addEventListener("afterprint", closeAfterPrint, { once: true });
    const timeout = window.setTimeout(() => {
      autoPrintTriggered.current = true;
      window.print();
    }, 150);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("afterprint", closeAfterPrint);
    };
  }, [autoPrint, exportSale, settingsQuery.isLoading]);

  function togglePrintCopy(copy: ExportSalePrintCopy) {
    setPrintCopies((current) =>
      !current.includes(copy)
        ? [...current, copy]
        : current.length === 1
          ? current
          : current.filter((value) => value !== copy)
    );
  }

  if (exportSaleQuery.isLoading || settingsQuery.isLoading) {
    return <GlobalLoader />;
  }

  return (
    <WorkspacePage
      className="billing-document-print-page"
      title={exportSale ? `${exportSale.invoiceNumber} print` : "Export Sales print"}
      description="Printable export sales document."
      actions={
        <div className="flex gap-2 print:hidden">
          <Button type="button" variant="outline" onClick={() => window.history.back()}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <Button type="button" variant="outline" onClick={() => void exportSaleQuery.refetch()}>
            <RefreshCw className={exportSaleQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
            Refresh
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="size-4" />
            Print
          </Button>
        </div>
      }
    >
      <div className="print:hidden">
        <PageTitle title="Export Sales Print" />
      </div>
      {exportSale ? (
        <section className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="min-w-0 overflow-x-auto">
            <div className="grid min-w-fit justify-center gap-6">
              {printCopies.map((copy) => (
                <div key={copy}>
                  <ExportSalePrintDocument copy={copy} exportSale={exportSale} />
                </div>
              ))}
            </div>
          </div>
          <Card className="h-fit rounded-md border-border/70 shadow-sm print:hidden xl:sticky xl:top-4 xl:mt-4">
            <CardHeader className="border-b border-border/70 px-4 py-3">
              <CardTitle className="text-sm">Print copies</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 p-2">
              {printCopyOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={printCopies.includes(option.value)}
                    onChange={() => togglePrintCopy(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </CardContent>
          </Card>
        </section>
      ) : (
        <div className="px-4 py-8 text-sm text-muted-foreground">
          Export sale print record was not found.
        </div>
      )}
    </WorkspacePage>
  );
}

const printCopyOptions: Array<{ label: string; value: ExportSalePrintCopy }> = [
  { label: "Original", value: "original" },
  { label: "Duplicate", value: "duplicate" },
  { label: "Office Copy", value: "office-copy" }
];

export function ExportSalePrintDocument({
  copy,
  exportSale
}: {
  copy: ExportSalePrintCopy;
  exportSale: ExportSale;
}) {
  const billingSettings = useBillingSettings().data;
  const { addressMode, billToLabel, shipToLabel } = resolveBillingPrintAddresses(
    billingSettings?.printing, "Buyer (Bill to)"
  );
  const showPo = billingSettings?.layout.usePo ?? false;
  const showDc = billingSettings?.layout.useDc ?? false;
  const showColour = billingSettings?.layout.useColour ?? false;
  const showSize = billingSettings?.layout.useSize ?? false;
  const statesQuery = useQuery({
    queryFn: () => listExportSaleLocations("states"),
    queryKey: ["billing", "exportSale", "print", "states"]
  });
  const billingAddress = formatPrintAddress(exportSale.billingAddress, statesQuery.data ?? []);
  const shippingAddress = formatPrintAddress(
    exportSale.shippingAddress || exportSale.billingAddress,
    statesQuery.data ?? []
  );
  const pages = paginateBillingPrintItems(exportSale.items);
  const terms = resolveBillingPrintTerms(billingSettings, "exportSales", exportSale.terms);

  return (
    <WorkspacePrintSheet className="billing-print-document billing-paper">
      {pages.map((items, pageIndex) => (
        <ExportSalePrintPage
          key={`exportSale-print-page-${pageIndex}`}
          copy={copy}
          items={items}
          isLastPage={pageIndex === pages.length - 1}
          isMultiPage={pages.length > 1}
          pageIndex={pageIndex}
          pageCount={pages.length}
          addressMode={addressMode}
          billToLabel={billToLabel}
          shipToLabel={shipToLabel}
          billingAddress={billingAddress}
          shippingAddress={shippingAddress}
          showColour={showColour}
          showDc={showDc}
          codeHeading={classificationHeading(exportSale.items, billingSettings?.layout.classificationHeading)}
          showPo={showPo}
          showSize={showSize}
          terms={terms}
          exportSale={exportSale}
        />
      ))}
    </WorkspacePrintSheet>
  );
}

function ExportSalePrintPage({
  copy,
  items,
  isLastPage,
  isMultiPage,
  pageIndex,
  pageCount,
  addressMode,
  billToLabel,
  shipToLabel,
  billingAddress,
  shippingAddress,
  showColour,
  showDc,
  codeHeading,
  showPo,
  showSize,
  terms,
  exportSale
}: {
  copy: ExportSalePrintCopy;
  items: Array<{ item: ExportSale["items"][number]; index: number }>;
  isLastPage: boolean;
  isMultiPage: boolean;
  pageIndex: number;
  pageCount: number;
  addressMode: "billing_only" | "billing_and_shipping";
  billToLabel: string;
  shipToLabel: string;
  billingAddress: { address: string; state: string };
  shippingAddress: { address: string; state: string };
  showColour: boolean;
  showDc: boolean;
  codeHeading: string;
  showPo: boolean;
  showSize: boolean;
  terms: string;
  exportSale: ExportSale;
}) {
  const splitTax = exportSale.taxType === "cgst-sgst";
  const blankLines = getBillingPrintDummyLineCount(
    items.map(({ item }) => exportSalePrintParticulars(item, showColour, showSize))
  );
  const headings = [
    "S.no",
    ...(showPo ? ["PO"] : []),
    ...(showDc ? ["DC"] : []),
    "Particulars",
    codeHeading,
    "Qty",
    "Rate",
    "Taxable",
    "GST %",
    "GST TAX",
    "Total"
  ];

  return (
    <article
      className={`bg-white px-3 py-3 text-[10px] text-black ${pageIndex > 0 ? "break-before-page" : ""}`}
    >
      <div className="border border-slate-300">
        <header className="border-b border-slate-300 px-3 py-2">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <span />
            <h1 className="text-center text-[11px] font-semibold tracking-wide">TAX INVOICE</h1>
            <span className="text-right text-[9px]">
              {printCopyLabel(copy)}
              {isMultiPage ? ` - Page ${pageIndex + 1} of ${pageCount}` : ""}
            </span>
          </div>
        </header>

        <BillingDocumentHeader />

        {addressMode === "billing_and_shipping" ? (
          <section className="space-y-1 border-b border-slate-300 px-2 py-2 text-[10px]">
            <PrintPair label="Invoice No:">
              {exportSale.invoiceNumber || exportSale.invoiceNumber}
            </PrintPair>
            <PrintPair label="Date:">{formatDate(exportSale.issuedOn)}</PrintPair>
            <PrintPair label="Work Order:">{exportSale.workOrderNo || "-"}</PrintPair>
          </section>
        ) : null}

        <section className="grid border-b border-slate-300 text-[10px] sm:grid-cols-2">
          <div className="min-h-[7.75rem] px-2 py-2">
            <div className="font-medium">{billToLabel}</div>
            <div className="mt-1 font-semibold">M/s. {exportSale.customerName}</div>
            <div className="mt-1 whitespace-pre-wrap">
              {billingAddress.address || "Address not set"}
            </div>
            <div className="mt-1 grid grid-cols-[max-content_1fr] gap-x-1">
              <span>GSTIN/UIN :</span>
              <span>{exportSale.customerGstin || "-"}</span>
              <span>State Name :</span>
              <span>{billingAddress.state || "-"}</span>
            </div>
          </div>
          <div className="min-h-[7.75rem] border-l border-slate-300 px-2 py-2">
            {addressMode === "billing_only" ? (
              <DocumentDetails
                number={exportSale.invoiceNumber}
                date={formatDate(exportSale.issuedOn)}
                workOrder={exportSale.workOrderNo}
              />
            ) : (
              <>
                <div className="font-medium">{shipToLabel}</div>
                <div className="mt-1 font-semibold">M/s. {exportSale.customerName}</div>
                <div className="mt-1 whitespace-pre-wrap">
                  {shippingAddress.address || "Address not set"}
                </div>
                <div className="mt-1 grid grid-cols-[max-content_1fr] gap-x-1">
                  <span>GSTIN/UIN :</span>
                  <span>{exportSale.customerGstin || "-"}</span>
                  <span>State Name :</span>
                  <span>{shippingAddress.state || "-"}</span>
                </div>
              </>
            )}
          </div>
        </section>

        <section>
          <table className="w-full table-fixed border-collapse text-[10px]">
            <colgroup>
              <col className="w-[4.5%]" />
              {showPo ? <col className="w-[7%]" /> : null}
              {showDc ? <col className="w-[7%]" /> : null}
              <col className="w-[39%]" />
              <col className="w-[10ch]" />
              <col className="w-[5.5%]" />
              <col className="w-[8%]" />
              <col className="w-[9%]" />
              <col className="w-[7%]" />
              <col className="w-[10%]" />
              <col className="w-[9%]" />
            </colgroup>
            <thead>
              <tr className="border-b-[3px] border-double border-slate-300">
                {headings.map((heading) => (
                  <th
                    key={heading}
                    className={`border-r border-slate-300 py-1 text-center font-semibold leading-tight last:border-r-0 ${
                      heading === "Particulars" ? "px-1.5 text-left" : "px-1"
                    }`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageIndex > 0 ? (
                <ExportSalePrintPageTotalRow
                  items={exportSale.items.slice(0, items[0]?.index ?? 0)}
                  label="Carried forward"
                  leadingColumnCount={3 + Number(showPo) + Number(showDc)}
                  showContinuation={false}
                />
              ) : null}
              {items.map(({ item, index }, pageItemIndex) => (
                <ExportSalePrintItemRow
                  key={item.id}
                  item={item}
                  index={index}
                  isFirst={pageItemIndex === 0}
                  showColour={showColour}
                  showDc={showDc}
                  showPo={showPo}
                  showSize={showSize}
                />
              ))}
              {Array.from({ length: blankLines }).map((_, index) => (
                <ExportSalePrintBlankRow
                  key={`blank-${pageIndex}-${index}`}
                  columnCount={headings.length}
                />
              ))}
              {isLastPage ? (
                <ExportSalePrintTotalRow
                  exportSale={exportSale}
                  leadingColumnCount={3 + Number(showPo) + Number(showDc)}
                />
              ) : (
                <ExportSalePrintPageTotalRow
                  items={items.map(({ item }) => item)}
                  leadingColumnCount={3 + Number(showPo) + Number(showDc)}
                />
              )}
            </tbody>
          </table>
        </section>

        {isLastPage ? (
          <>
            <section className="grid grid-cols-[1fr_12rem] border-t border-slate-300">
              <div className="border-r border-slate-300 px-2 py-2 text-[9px] leading-4">
                <div className="font-medium">E&amp;OE</div>
                <div className="mt-1 whitespace-pre-wrap">{terms}</div>
                <div className="mt-5">
                  <div className="font-medium">Amount (in words)</div>
                  <div className="mt-1">{amountInWords(exportSale.amount)}</div>
                </div>
              </div>
              <div className="text-[9px]">
                <PrintTotal label="Taxable Value" value={money(exportSale.subtotal)} />
                {splitTax ? (
                  <>
                    <PrintTotal
                      label="Total CGST"
                      value={money(
                        exportSale.items.reduce((sum, item) => sum + item.cgstAmount, 0)
                      )}
                    />
                    <PrintTotal
                      label="Total SGST"
                      value={money(
                        exportSale.items.reduce((sum, item) => sum + item.sgstAmount, 0)
                      )}
                    />
                  </>
                ) : (
                  <PrintTotal label="Total IGST" value={money(exportSale.taxAmount)} />
                )}
                <PrintTotal label="Total GST" value={money(exportSale.taxAmount)} />
                <PrintTotal label="Round Off" value={money(exportSale.roundOff)} />
                <PrintTotal label="GRAND TOTAL" strong value={money(exportSale.amount)} />
              </div>
            </section>
            <section className="grid min-h-[5rem] grid-cols-[1fr_18rem] border-t border-slate-300">
              <div className="flex items-end border-r border-slate-300 px-2 py-2 text-[9px]">
                <div className="mt-4">Receiver Sign</div>
              </div>
              <div className="grid grid-rows-[1fr_auto] px-2 py-2 text-[9px]">
                <div className="font-semibold">
                  For <BillingCompanyName />
                </div>
                <div className="font-semibold">Authorised Signatory</div>
              </div>
            </section>
            <footer className="border-t border-slate-300 px-2 py-1 text-[9px]">
              Subject to Tiruppur Jurisdiction
            </footer>
          </>
        ) : null}
      </div>
    </article>
  );
}

function ExportSalePrintItemRow({
  item,
  index,
  isFirst,
  showColour,
  showDc,
  showPo,
  showSize
}: {
  item: ExportSale["items"][number];
  index: number;
  isFirst: boolean;
  showColour: boolean;
  showDc: boolean;
  showPo: boolean;
  showSize: boolean;
}) {
  const { primary: primaryParticulars, variant: variantParticulars } = exportSalePrintParticulars(
    item,
    showColour,
    showSize
  );

  return (
    <tr
      className={`h-[33px] align-top ${isFirst ? "[&>td]:pb-[1.5px] [&>td]:pt-[5px]" : "[&>td]:py-[1.5px]"}`}
    >
      <td className="border-r border-slate-300 px-1 text-center">{index + 1}</td>
      {showPo ? (
        <td className="break-words border-r border-slate-300 px-1 text-center">
          {hasDisplayValue(item.poNo) ? item.poNo : ""}
        </td>
      ) : null}
      {showDc ? (
        <td className="break-words border-r border-slate-300 px-1 text-center">
          {hasDisplayValue(item.dcNo) ? item.dcNo : ""}
        </td>
      ) : null}
      <td className="whitespace-normal break-words border-r border-slate-300 px-1.5 [overflow-wrap:anywhere]">
        <div className="font-medium text-[10px] leading-[11px]">{primaryParticulars}</div>
        {variantParticulars ? (
          <div className="pl-2 text-[9px] leading-[10px]">{variantParticulars}</div>
        ) : null}
      </td>
      <td className="whitespace-nowrap border-r border-slate-300 px-1 text-center">
        {item.hsnCode?.trim()}
      </td>
      <td className="border-r border-slate-300 px-1 text-center">{item.quantity}</td>
      <td className="border-r border-slate-300 px-1 text-right">{money(item.rate)}</td>
      <td className="border-r border-slate-300 px-1 text-right">{money(item.taxableAmount)}</td>
      <td className="border-r border-slate-300 px-1 text-center">{item.taxRate}%</td>
      <td className="border-r border-slate-300 px-1 text-right">{money(item.taxAmount)}</td>
      <td className="px-1 text-right">{money(item.lineTotal)}</td>
    </tr>
  );
}

function exportSalePrintParticulars(
  item: ExportSale["items"][number],
  showColour: boolean,
  showSize: boolean
) {
  return {
    primary: [item.productName, item.description].filter(hasDisplayValue).join(" - "),
    variant: [
      showColour && hasDisplayValue(item.colour) ? "Colour : " + item.colour : "",
      showSize && hasDisplayValue(item.size) ? "Size : " + item.size : ""
    ]
      .filter(hasDisplayValue)
      .join(" - ")
  };
}

function ExportSalePrintBlankRow({ columnCount }: { columnCount: number }) {
  return (
    <tr className="h-[11px]">
      {Array.from({ length: columnCount }).map((_, index) => (
        <td key={index} className={index === columnCount - 1 ? "" : "border-r border-slate-300"} />
      ))}
    </tr>
  );
}

function ExportSalePrintTotalRow({
  exportSale,
  leadingColumnCount
}: {
  exportSale: ExportSale;
  leadingColumnCount: number;
}) {
  return (
    <tr className="border-t border-slate-300 font-semibold">
      <td className="whitespace-nowrap border-r border-slate-300 px-1.5 py-1 text-left" colSpan={2}>
        E&amp;OE
      </td>
      <td
        className="border-r border-slate-300 px-1 py-1 text-right"
        colSpan={leadingColumnCount - 2}
      >
        Total
      </td>
      <td className="border-r border-slate-300 px-1 py-1 text-center">
        {exportSale.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
      </td>
      <td className="border-r border-slate-300 px-1 py-1" />
      <td className="border-r border-slate-300 px-1 py-1 text-right">
        {money(exportSale.subtotal)}
      </td>
      <td className="border-r border-slate-300 px-1 py-1" />
      <td className="border-r border-slate-300 px-1 py-1 text-right">
        {money(exportSale.taxAmount)}
      </td>
      <td className="px-1 py-1 text-right">{money(exportSale.amount)}</td>
    </tr>
  );
}

function ExportSalePrintPageTotalRow({
  items,
  label = "Page total",
  leadingColumnCount,
  showContinuation = true
}: {
  items: ExportSale["items"];
  label?: string;
  leadingColumnCount: number;
  showContinuation?: boolean;
}) {
  const quantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const taxableAmount = items.reduce((sum, item) => sum + Number(item.taxableAmount || 0), 0);
  const taxAmount = items.reduce((sum, item) => sum + Number(item.taxAmount || 0), 0);
  const lineTotal = items.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0);

  return (
    <>
      <tr className="border-t border-slate-300 font-semibold">
        <td className="border-r border-slate-300 px-1 py-1 text-right" colSpan={leadingColumnCount}>
          {label}
        </td>
        <td className="border-r border-slate-300 px-1 py-1 text-center">{quantity}</td>
        <td className="border-r border-slate-300 px-1 py-1" />
        <td className="border-r border-slate-300 px-1 py-1 text-right">{money(taxableAmount)}</td>
        <td className="border-r border-slate-300 px-1 py-1" />
        <td className="border-r border-slate-300 px-1 py-1 text-right">{money(taxAmount)}</td>
        <td className="px-1 py-1 text-right">{money(lineTotal)}</td>
      </tr>
      {showContinuation ? (
        <tr>
          <td
            className="border-t border-slate-300 px-1 py-1 text-right font-semibold"
            colSpan={leadingColumnCount + 6}
          >
            To be continued...
          </td>
        </tr>
      ) : null}
    </>
  );
}

function hasDisplayValue(value: string | null | undefined) {
  const normalized = value?.trim() ?? "";
  return Boolean(normalized && normalized !== "-");
}

function PrintPair({ children, label }: { children: string; label: string }) {
  return (
    <div className="grid grid-cols-[5rem_1fr] gap-x-2">
      <span>{label}</span>
      <span className="font-semibold">{children}</span>
    </div>
  );
}

function DocumentDetails({
  date,
  number,
  workOrder
}: {
  date: string;
  number: string;
  workOrder: string;
}) {
  return (
    <>
      <div className="font-medium">Document details</div>
      <div className="mt-2 grid grid-cols-[5rem_1fr] gap-x-2">
        <span>Invoice No</span>
        <span className="font-semibold">{number}</span>
        <span>Date</span>
        <span>{date}</span>
        <span>Work Order</span>
        <span>{workOrder || "-"}</span>
      </div>
    </>
  );
}

function formatPrintAddress(value: string, states: ExportSaleLocationRecord[]) {
  const lines = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const stateAndPin = [...lines].reverse().find((line) => line.includes(" - ")) ?? "";
  const [stateName = "", ...pinParts] = stateAndPin
    .split(" - ")
    .map((part) => part.trim())
    .filter(Boolean);
  const state = states.find(
    (record) => record.name.trim().toLowerCase() === stateName.toLowerCase()
  );
  const addressLines = lines.filter(
    (line) => line !== stateAndPin && line.toLowerCase() !== "india"
  );
  const address = [...addressLines, ...pinParts].filter(Boolean).join(" - ");
  const stateLabel = stateName ? `${stateName}${state?.code ? ` (${state.code})` : ""}` : "";
  return { address, state: stateLabel };
}

function PrintTotal({ label, strong, value }: { label: string; strong?: boolean; value: string }) {
  return (
    <div
      className={`grid grid-cols-[1fr_auto] gap-x-3 border-b border-slate-300 px-2 py-1.5 ${strong ? "font-semibold" : ""}`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function printCopyLabel(copy: ExportSalePrintCopy) {
  if (copy === "duplicate") return "Duplicate";
  if (copy === "office-copy") return "Office Copy";
  return "Original";
}

function money(value: number) {
  return formatMoney(value).replace("₹", "").trim();
}

function amountInWords(value: number) {
  const amount = Math.round(Number(value || 0));
  if (!amount) return "Zero Rupees Only";
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen"
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety"
  ];
  const chunk = (num: number): string => {
    if (num < 20) return ones[num] || "";
    if (num < 100)
      return [tens[Math.floor(num / 10)] || "", ones[num % 10] || ""].filter(Boolean).join(" ");
    return [ones[Math.floor(num / 100)] || "", "Hundred", chunk(num % 100)]
      .filter(Boolean)
      .join(" ");
  };
  const parts: string[] = [];
  const crore = Math.floor(amount / 10000000);
  const lakh = Math.floor((amount % 10000000) / 100000);
  const thousand = Math.floor((amount % 100000) / 1000);
  const hundred = amount % 1000;
  if (crore) parts.push(`${chunk(crore)} Crore`);
  if (lakh) parts.push(`${chunk(lakh)} Lakh`);
  if (thousand) parts.push(`${chunk(thousand)} Thousand`);
  if (hundred) parts.push(chunk(hundred));
  return `${parts.join(" ")} Rupees Only`;
}
