import "../../shared/document/billing-paper.css";
import { defaultBillingGstDeclaration } from "../settings/settings.types";
import { useEffect, useRef } from "react";
import { WorkspacePrintSheet } from "@cxapp/ui/workspace/print";
import { ArrowLeft, Printer, RefreshCw } from "lucide-react";
import { Button } from "@cxapp/ui/components/button";
import { GlobalLoader } from "@cxapp/ui/components/global-loader";
import { WorkspacePage } from "@cxapp/ui/workspace/page";
import {
  useCompanyBranding,
  type CompanyRecord
} from "@cxapp/core-web/modules/organisation/company";
import { PageTitle } from "../../shared/document/PageTitle";
import {
  getBillingPrintDummyLineCount,
  paginateBillingPrintItems
} from "../../shared/document/print-pagination";
import {
  BillingCompanyName,
  BillingDocumentHeader,
  useBillingDocumentTitle,
  useBillingSettings,
  resolveBillingPrintAddresses,
  resolveBillingPrintTerms
} from "../settings";
import { useQuotationRecord } from "./quotation.hooks";
import { formatDate, formatMoney } from "./quotation.services";
import type { Quotation, QuotationAddressDetails } from "./quotation.types";

export type QuotationPrintCopy = "duplicate" | "office-copy" | "original";

export function QuotationPrintRoutePage() {
  const search = new URLSearchParams(window.location.search);
  const quotationId = search.get("id");
  const autoPrint = search.get("autoprint") === "1";
  const quotationQuery = useQuotationRecord(quotationId, true);
  const settingsQuery = useBillingSettings();
  const autoPrintTriggered = useRef(false);

  useEffect(() => {
    if (!autoPrint || !quotationQuery.data || settingsQuery.isLoading || autoPrintTriggered.current)
      return;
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
  }, [autoPrint, quotationQuery.data, settingsQuery.isLoading]);

  if (quotationQuery.isLoading || settingsQuery.isLoading) {
    return <GlobalLoader />;
  }

  return (
    <WorkspacePage
      className="billing-document-print-page"
      title={
        quotationQuery.data ? `${quotationQuery.data.quotationNumber} print` : "Quotation print"
      }
      description="Printable quotation document."
      actions={
        <div className="flex gap-2 print:hidden">
          <Button type="button" variant="outline" onClick={() => window.history.back()}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <Button type="button" variant="outline" onClick={() => void quotationQuery.refetch()}>
            <RefreshCw className={quotationQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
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
        <PageTitle title="Quotation Print" />
      </div>
      {quotationQuery.data ? (
        <QuotationPrintDocument copy="original" quotation={quotationQuery.data} />
      ) : (
        <div className="px-4 py-8 text-sm text-muted-foreground">
          Quotation print record was not found.
        </div>
      )}
    </WorkspacePage>
  );
}

export function QuotationPrintDocument({
  copy,
  quotation
}: {
  copy: QuotationPrintCopy;
  quotation: Quotation;
}) {
  const billingSettings = useBillingSettings().data;
  const documentTitle = useBillingDocumentTitle("quotation");
  const company = useCompanyBranding(quotation.companyId).company;
  const layout = billingSettings?.layout;
  const { addressMode, billToLabel, shipToLabel } = resolveBillingPrintAddresses(
    billingSettings?.printing
  );
  const primaryBankAccount =
    billingSettings?.printing.printAccountNumber === true
      ? (company?.bankAccounts.find(
          (account) => account.isPrimary && hasDisplayValue(account.accountNumber)
        ) ?? null)
      : null;
  const showPo = layout?.usePo ?? false;
  const showDc = layout?.useDc ?? false;
  const showColour = layout?.useColour ?? false;
  const showSize = layout?.useSize ?? false;
  const showWorkOrder = layout?.useWorkOrder ?? true;
  const showCustomJobNo = billingSettings?.customise.quotationCustomJobNo === true;
  const pages = paginateBillingPrintItems(quotation.items);
  const resolvedTerms = resolveBillingPrintTerms(billingSettings, "quotation", quotation.terms);
  const terms = quotation.taxType === "none"
    ? resolvedTerms.replace(defaultBillingGstDeclaration, "").trim()
    : resolvedTerms;

  return (
    <WorkspacePrintSheet className="billing-print-document billing-paper">
      {pages.map((items, pageIndex) => (
        <QuotationPrintPage
          key={`quotation-print-page-${pageIndex}`}
          copy={copy}
          documentTitle={documentTitle}
          items={items}
          isLastPage={pageIndex === pages.length - 1}
          isMultiPage={pages.length > 1}
          pageIndex={pageIndex}
          pageCount={pages.length}
          addressMode={addressMode}
          billToLabel={billToLabel}
          shipToLabel={shipToLabel}
          bankAccount={primaryBankAccount}
          showColour={showColour}
          showDc={showDc}
          showPo={showPo}
          showSize={showSize}
          showWorkOrder={showWorkOrder}
          showCustomJobNo={showCustomJobNo}
          terms={terms}
          quotation={quotation}
        />
      ))}
    </WorkspacePrintSheet>
  );
}

function QuotationPrintPage({
  copy,
  documentTitle,
  items,
  isLastPage,
  isMultiPage,
  pageIndex,
  pageCount,
  addressMode,
  billToLabel,
  shipToLabel,
  bankAccount,
  showColour,
  showDc,
  showPo,
  showSize,
  showWorkOrder,
  showCustomJobNo,
  terms,
  quotation
}: {
  copy: QuotationPrintCopy;
  documentTitle: string;
  items: Array<{ item: Quotation["items"][number]; index: number }>;
  isLastPage: boolean;
  isMultiPage: boolean;
  pageIndex: number;
  pageCount: number;
  addressMode: "billing_only" | "billing_and_shipping";
  billToLabel: string;
  shipToLabel: string;
  bankAccount: CompanyRecord["bankAccounts"][number] | null;
  showColour: boolean;
  showDc: boolean;
  showPo: boolean;
  showSize: boolean;
  showWorkOrder: boolean;
  showCustomJobNo: boolean;
  terms: string;
  quotation: Quotation;
}) {
  const withGst = quotation.taxType !== "none";
  const discountVisible = !withGst && (quotation.showDiscount ?? true);
  const splitTax = quotation.taxType === "cgst-sgst";
  const blankLines = getBillingPrintDummyLineCount(
    items.map(({ item }) => quotationPrintParticulars(item, showColour, showSize))
  );
  const headings = [
    "S.no",
    ...(showPo ? ["PO"] : []),
    ...(showDc ? ["DC"] : []),
    "Particulars",
    "HSN/SAC",
    "Qty",
    "Rate",
    ...(withGst ? ["Taxable", "GST %", "GST TAX", "Total"] : [...(discountVisible ? ["Discount"] : []), "Amount"])
  ];

  return (
    <article
      className={`bg-white px-2 text-[10px] text-black ${pageIndex > 0 ? "break-before-page" : ""}`}
    >
      <div className="border border-slate-300">
        <header className="border-b border-slate-300 px-2 py-1">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <span />
            <h1 className="text-center text-[11px] font-semibold uppercase tracking-wide">
              {documentTitle}
            </h1>
            <span className="text-right text-[9px]">
              {printCopyLabel(copy)}
              {isMultiPage ? ` - Page ${pageIndex + 1} of ${pageCount}` : ""}
            </span>
          </div>
        </header>

        <BillingDocumentHeader showGstin={withGst} />

        {addressMode === "billing_and_shipping" ? (
          <section className="space-y-1 border-b border-slate-300 px-1.5 py-1.5 text-[10px]">
            <QuotationDocumentDetails
              quotation={quotation}
              showWorkOrder={showWorkOrder}
              showCustomJobNo={showCustomJobNo}
            />
          </section>
        ) : null}

        <section
          className={`grid border-b border-slate-300 text-[10px] ${
            addressMode === "billing_only" ? "sm:grid-cols-[51.5%_48.5%]" : "sm:grid-cols-2"
          }`}
        >
          <div className="px-1.5 py-1.5">
            <div className="font-medium">
              {billToLabel}
            </div>
            <QuotationBuyerAddress
              address={quotation.billingAddressDetails}
              gstin={withGst ? quotation.customerGstin : null}
              name={quotation.customerName}
            />
          </div>
          <div className="border-l border-slate-300 px-1.5 py-1.5">
            {addressMode === "billing_only" ? (
              <div className="space-y-1">
                <QuotationDocumentDetails
                  quotation={quotation}
                  showWorkOrder={showWorkOrder}
                  showCustomJobNo={showCustomJobNo}
                />
              </div>
            ) : (
              <>
                <div className="font-medium">{shipToLabel}</div>
                <QuotationBuyerAddress
                  address={quotation.shippingAddressDetails}
                  gstin={withGst ? quotation.customerGstin : null}
                  name={quotation.customerName}
                />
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
              <col className={withGst ? "w-[39%]" : "w-[55%]"} />
              <col className="w-[9%]" />
              <col className="w-[6%]" />
              <col className="w-[8%]" />
              {withGst || discountVisible ? <col className="w-[9%]" /> : null}
              {withGst ? (
                <>
                  <col className="w-[7%]" />
                  <col className="w-[9%]" />
                </>
              ) : null}
              <col className="w-[10%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-slate-300">
                {headings.map((heading) => (
                  <th
                    key={heading}
                    className="border-r border-slate-300 px-1 py-1 text-center font-semibold last:border-r-0"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageIndex > 0 ? (
                <QuotationPrintPageTotalRow
                  items={quotation.items.slice(0, items[0]?.index ?? 0)}
                  label="Carried forward"
                  leadingColumnCount={3 + Number(showPo) + Number(showDc)}
                  discountVisible={discountVisible}
                  withGst={withGst}
                  showContinuation={false}
                />
              ) : null}
              {items.map(({ item, index }, pageItemIndex) => (
                <QuotationPrintItemRow
                  key={item.id}
                  item={item}
                  index={index}
                  isFirst={pageItemIndex === 0}
                  showColour={showColour}
                  showDc={showDc}
                  showPo={showPo}
                  showSize={showSize}
                  discountVisible={discountVisible}
                  withGst={withGst}
                />
              ))}
              {Array.from({ length: blankLines }).map((_, index) => (
                <QuotationPrintBlankRow
                  key={`blank-${pageIndex}-${index}`}
                  columnCount={headings.length}
                />
              ))}
              {isLastPage ? (
                <QuotationPrintTotalRow
                  quotation={quotation}
                  leadingColumnCount={3 + Number(showPo) + Number(showDc)}
                  discountVisible={discountVisible}
                  withGst={withGst}
                />
              ) : (
                <QuotationPrintPageTotalRow
                  items={items.map(({ item }) => item)}
                  leadingColumnCount={3 + Number(showPo) + Number(showDc)}
                  discountVisible={discountVisible}
                  withGst={withGst}
                />
              )}
            </tbody>
          </table>
        </section>

        {isLastPage ? (
          <>
            <section className="border-t border-slate-300">
              <div className="grid grid-cols-[1fr_12rem]">
                <div className="border-r border-slate-300 px-1.5 py-0.5 text-[9px] leading-3">
                  <div className="font-medium">E&amp;OE</div>
                  <div className="mt-0.5 whitespace-pre-wrap">{terms}</div>
                  {bankAccount ? <QuotationPrintBankDetails bankAccount={bankAccount} /> : null}
                </div>
                <div className="text-[9px]">
                  <PrintTotal
                    label={withGst ? "Taxable Value" : "Subtotal"}
                    value={money(quotation.subtotal)}
                  />
                  {withGst && (splitTax ? (
                    <>
                      <PrintTotal
                        label="Total CGST"
                        value={money(
                          quotation.items.reduce((sum, item) => sum + item.cgstAmount, 0)
                        )}
                      />
                      <PrintTotal
                        label="Total SGST"
                        value={money(
                          quotation.items.reduce((sum, item) => sum + item.sgstAmount, 0)
                        )}
                      />
                    </>
                  ) : (
                    <PrintTotal label="Total IGST" value={money(quotation.taxAmount)} />
                  ))}
                  {withGst ? (
                    <PrintTotal label="Total GST" value={money(quotation.taxAmount)} />
                  ) : null}
                  {!withGst && (quotation.finalDiscountAmount ?? 0) > 0 ? (
                    <PrintTotal label={"Final discount (" + quotation.finalDiscount + ")"} value={money(quotation.finalDiscountAmount ?? 0)} />
                  ) : null}
                  <PrintTotal
                    borderBottom={false}
                    label="Round Off"
                    value={money(quotation.roundOff)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-[1fr_12rem] border-t border-slate-300">
                <div className="flex flex-wrap items-baseline gap-x-1 border-r border-slate-300 px-1.5 py-0.5 text-[9px] leading-3">
                  <span className="shrink-0 font-medium">Amount (in words):</span>
                  <span className="min-w-0 flex-1">{amountInWords(quotation.amount)}</span>
                </div>
                <PrintTotal label="GRAND TOTAL" strong value={money(quotation.amount)} />
              </div>
            </section>
            <section className="grid min-h-[4.5rem] grid-cols-[1fr_18rem] border-t border-slate-300">
              <div className="flex items-end border-r border-slate-300 px-1.5 py-0.5 text-[9px]">
                <div>Receiver Sign</div>
              </div>
              <div className="grid grid-rows-[1fr_auto] px-1.5 py-0.5 text-[9px]">
                <div className="font-semibold">
                  For <BillingCompanyName />
                </div>
                <div className="font-semibold">Authorised Signatory</div>
              </div>
            </section>
            <footer className="border-t border-slate-300 px-1.5 py-1 text-[9px]">
              Subject to Tiruppur Jurisdiction
            </footer>
          </>
        ) : null}
      </div>
    </article>
  );
}

function QuotationPrintItemRow({
  item,
  index,
  isFirst,
  showColour,
  showDc,
  showPo,
  showSize,
  discountVisible,
  withGst
}: {
  item: Quotation["items"][number];
  index: number;
  isFirst: boolean;
  showColour: boolean;
  showDc: boolean;
  showPo: boolean;
  showSize: boolean;
  discountVisible: boolean;
  withGst: boolean;
}) {
  const { primary: primaryParticulars, variant: variantParticulars } = quotationPrintParticulars(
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
        <td className="border-r border-slate-300 px-1 text-center">{item.poNo || "-"}</td>
      ) : null}
      {showDc ? (
        <td className="border-r border-slate-300 px-1 text-center">{item.dcNo || "-"}</td>
      ) : null}
      <td className="whitespace-normal break-words border-r border-slate-300 px-1 [overflow-wrap:anywhere]">
        <div className="font-medium text-[10px] leading-[11px]">{primaryParticulars}</div>
        {variantParticulars ? (
          <div className="pl-2 text-[9px] leading-[10px]">{variantParticulars}</div>
        ) : null}
      </td>
      <td className="border-r border-slate-300 px-1 text-center">{item.hsnCode.trim() || "-"}</td>
      <td className="border-r border-slate-300 px-1 text-center">{item.quantity}</td>
      <td className="border-r border-slate-300 px-1 text-right">{money(item.rate)}</td>
      {discountVisible ? <td className="border-r border-slate-300 px-1 text-right">{item.discount || "—"}</td> : null}
      <td className="border-r border-slate-300 px-1 text-right">{money(item.taxableAmount)}</td>
      {withGst ? (
        <>
          <td className="border-r border-slate-300 px-1 text-center">{item.taxRate}%</td>
          <td className="border-r border-slate-300 px-1 text-right">{money(item.taxAmount)}</td>
        </>
      ) : null}
      {withGst ? <td className="px-1 text-right">{money(item.lineTotal)}</td> : null}
    </tr>
  );
}

function quotationPrintParticulars(
  item: Quotation["items"][number],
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

function QuotationPrintBlankRow({ columnCount }: { columnCount: number }) {
  return (
    <tr className="h-[11px]">
      {Array.from({ length: columnCount }).map((_, index) => (
        <td key={index} className={index === columnCount - 1 ? "" : "border-r border-slate-300"} />
      ))}
    </tr>
  );
}

function QuotationPrintTotalRow({
  leadingColumnCount,
  quotation,
  discountVisible,
  withGst
}: {
  leadingColumnCount: number;
  quotation: Quotation;
  discountVisible: boolean;
  withGst: boolean;
}) {
  return (
    <tr className="border-t border-slate-300 font-semibold">
      <td
        className="border-r border-slate-300 px-1.5 py-1.5 text-right"
        colSpan={leadingColumnCount}
      >
        Total
      </td>
      <td className="border-r border-slate-300 px-1.5 py-1.5 text-center">
        {quotation.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
      </td>
      <td className="border-r border-slate-300 px-1.5 py-1.5" />
      {discountVisible ? <td className="border-r border-slate-300 px-1.5 py-1.5" /> : null}
      <td className="border-r border-slate-300 px-1.5 py-1.5 text-right">
        {money(quotation.subtotal)}
      </td>
      {withGst ? (
        <>
          <td className="border-r border-slate-300 px-1.5 py-1.5" />
          <td className="border-r border-slate-300 px-1.5 py-1.5 text-right">
            {money(quotation.taxAmount)}
          </td>
        </>
      ) : null}
      {withGst ? <td className="px-1.5 py-1.5 text-right">{money(quotation.amount)}</td> : null}
    </tr>
  );
}

function QuotationPrintPageTotalRow({
  items,
  label = "Page total",
  leadingColumnCount,
  showContinuation = true,
  discountVisible,
  withGst
}: {
  items: Quotation["items"];
  label?: string;
  leadingColumnCount: number;
  showContinuation?: boolean;
  discountVisible: boolean;
  withGst: boolean;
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
        {discountVisible ? <td className="border-r border-slate-300 px-1 py-1" /> : null}
        <td className="border-r border-slate-300 px-1 py-1 text-right">{money(taxableAmount)}</td>
        {withGst ? (
          <>
            <td className="border-r border-slate-300 px-1 py-1" />
            <td className="border-r border-slate-300 px-1 py-1 text-right">{money(taxAmount)}</td>
          </>
        ) : null}
        {withGst ? <td className="px-1 py-1 text-right">{money(lineTotal)}</td> : null}
      </tr>
      {showContinuation ? (
        <tr>
          <td
            className="border-t border-slate-300 px-1 py-1 text-right font-semibold"
            colSpan={leadingColumnCount + (withGst ? 6 : 3 + Number(discountVisible))}
          >
            To be continued...
          </td>
        </tr>
      ) : null}
    </>
  );
}

function PrintPair({ children, label }: { children: string; label: string }) {
  return (
    <div className="grid grid-cols-[5rem_1fr] gap-x-2">
      <span>{label}</span>
      <span className="whitespace-pre-wrap break-words font-semibold">{children}</span>
    </div>
  );
}

function QuotationBuyerAddress({
  address,
  gstin,
  name
}: {
  address: QuotationAddressDetails;
  gstin: string | null;
  name: string;
}) {
  return (
    <div className="mt-1 space-y-0.5 leading-4">
      <div className="text-[11px] font-bold tracking-wide">M/s. {name || "-"}</div>
      <div>{address.addressLine1 || "-"}</div>
      <div>{address.addressLine2 || "-"}</div>
      <div>{quotationLocationLine(address)}</div>
      {gstin !== null ? <div>GSTIN/UIN : {gstin || "-"}</div> : null}
      <div>
        State : {address.stateName || "-"}, Code : {address.stateCode || "-"}
      </div>
    </div>
  );
}

function quotationLocationLine(address: QuotationAddressDetails) {
  const district = address.districtName
    ? /district$/i.test(address.districtName)
      ? address.districtName
      : `${address.districtName} District`
    : "";
  const location = [address.cityName, district, address.pincodeName].filter(Boolean).join(" - ");
  return `${location || "-"}.`;
}

function QuotationDocumentDetails({
  quotation,
  showWorkOrder,
  showCustomJobNo
}: {
  quotation: Quotation;
  showWorkOrder: boolean;
  showCustomJobNo: boolean;
}) {
  return (
    <>
      <PrintPair label="Quotation No:">{quotation.quotationNumber}</PrintPair>
      <PrintPair label="Date:">{formatDate(quotation.date)}</PrintPair>
      {showWorkOrder ? (
        <PrintPair label="Work Order No:">{quotation.workOrderNo || "-"}</PrintPair>
      ) : null}
      {showCustomJobNo ? (
        <PrintPair label="Job No:">{quotation.customJobNo || "-"}</PrintPair>
      ) : null}
    </>
  );
}

function QuotationPrintBankDetails({
  bankAccount
}: {
  bankAccount: CompanyRecord["bankAccounts"][number];
}) {
  return (
    <div className="mt-1.5">
      <div className="font-semibold">Bank Details</div>
      <div className="mt-0.5 grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)] gap-x-2">
        {hasDisplayValue(bankAccount.bankName) ? (
          <>
            <span>Bank</span>
            <span className="col-span-3 font-semibold">{bankAccount.bankName}</span>
          </>
        ) : null}
        {hasDisplayValue(bankAccount.holderName) ? (
          <>
            <span>A/c Name</span>
            <span className="col-span-3 font-semibold">{bankAccount.holderName}</span>
          </>
        ) : null}
        <span>A/c No.</span>
        <span className="font-semibold">{bankAccount.accountNumber}</span>
        <span>{hasDisplayValue(bankAccount.accountType) ? "Type" : ""}</span>
        <span className="font-semibold">{bankAccount.accountType || ""}</span>
        {hasDisplayValue(bankAccount.branch) ? (
          <>
            <span>Branch</span>
            <span className="font-semibold">{bankAccount.branch}</span>
          </>
        ) : null}
        {hasDisplayValue(bankAccount.ifsc) ? (
          <>
            <span>IFSC</span>
            <span className="font-semibold">{bankAccount.ifsc}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

function hasDisplayValue(value: string | null | undefined) {
  const normalized = value?.trim() ?? "";
  return Boolean(normalized && normalized !== "-");
}

function PrintTotal({
  borderBottom = true,
  label,
  strong,
  value
}: {
  borderBottom?: boolean;
  label: string;
  strong?: boolean;
  value: string;
}) {
  return (
    <div
      className={`grid grid-cols-[1fr_auto] gap-x-3 px-1.5 py-1 ${borderBottom ? "border-b border-slate-300" : ""} ${strong ? "h-full items-center text-[10px] font-bold" : ""}`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function printCopyLabel(copy: QuotationPrintCopy) {
  if (copy === "duplicate") return "Duplicate";
  if (copy === "office-copy") return "Office Copy";
  return "Original";
}

function money(value: number) {
  return formatMoney(value).replace("Ã¢â€šÂ¹", "").trim();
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
