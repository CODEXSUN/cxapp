export const defaultBillingGstDeclaration =
  "We hereby certify that our registration under the GST Act 2017 is in force on the date on which sale of goods specified in this invoice is made by us and the sale is effected in the regular course of business.";

export type BillingGstApiMode = "none" | "einvoice_eway" | "einvoice_only" | "eway_only";

export type BillingDocumentKind = "quotation" | "sales" | "purchase" | "payment" | "receipt";
export type BillingNumberDocumentKind = BillingDocumentKind | "exportSales";
export type BillingTermsDocumentKind = "quotation" | "sales" | "purchase" | "exportSales";
export type BillingDocumentNumberSettings = {
  automatic: boolean;
  nextNumber: number;
  padding: number;
  prefix: string;
  separator: string;
  suffix: string;
  usePrefix: boolean;
  useSeparator: boolean;
  useSuffix: boolean;
};

export type BillingDocumentLayoutSettings = {
  useColour: boolean;
  useDc: boolean;
  useEinvoice: boolean;
  useEway: boolean;
  usePo: boolean;
  useSize: boolean;
  classificationHeading: "auto" | "HSN" | "SAC";
  showDiscount: boolean;
  useWorkOrder: boolean;
};

export type BillingSettings = {
  features: {
    exportSales: boolean;
    quotation: boolean;
    tconnect: boolean;
  };
  gstApiMode: BillingGstApiMode;
  layout: BillingDocumentLayoutSettings;
  numbering: Record<BillingNumberDocumentKind, BillingDocumentNumberSettings>;
  customise: {
    documentTitles: Record<BillingDocumentKind, string>;
    printLanguage: "english";
    quotationCustomJobNo?: boolean;
  };
  printing: {
    addressMode: "billing_only" | "billing_and_shipping";
    billToLabel?: string;
    shipToLabel?: string;
    customTerms: string;
    defaultTerms: string;
    documentTerms: Record<BillingTermsDocumentKind, string>;
    letterhead: {
      addressColor: string;
      addressFont: string;
      addressSize: number;
      borderColor: string;
      companyColor: string;
      companyFont: string;
      companySize: number;
      contactSize: number;
      headerHeightMm: number;
      logoHeightMm: number;
      logoLeftMm: number;
      logoTopMm: number;
      logoWidthMm: number;
      taxSize: number;
    };
    printAccountNumber: boolean;
    printQrAccountDetails: boolean;
    printWithLogo: boolean;
    useCustomTerms: boolean;
  };
};

export type BillingSalesSettings = BillingSettings;

export const defaultBillingDocumentLayoutSettings: BillingDocumentLayoutSettings = {
  useColour: true,
  useDc: false,
  useEinvoice: true,
  useEway: true,
  usePo: false,
  useSize: true,
  classificationHeading: "auto",
  showDiscount: false,
  useWorkOrder: true
};

export const defaultBillingSettings: BillingSettings = {
  features: {
    exportSales: false,
    quotation: true,
    tconnect: true
  },
  gstApiMode: "einvoice_eway",
  layout: { ...defaultBillingDocumentLayoutSettings },
  numbering: {
    exportSales: {
      automatic: true,
      nextNumber: 1,
      padding: 4,
      prefix: "EXP",
      separator: "-",
      suffix: "",
      usePrefix: true,
      useSeparator: true,
      useSuffix: false
    },
    payment: {
      automatic: true,
      nextNumber: 1,
      padding: 4,
      prefix: "PAY",
      separator: "-",
      suffix: "",
      usePrefix: true,
      useSeparator: true,
      useSuffix: false
    },
    purchase: {
      automatic: true,
      nextNumber: 1,
      padding: 4,
      prefix: "PUR",
      separator: "-",
      suffix: "",
      usePrefix: true,
      useSeparator: true,
      useSuffix: false
    },
    quotation: {
      automatic: true,
      nextNumber: 1,
      padding: 4,
      prefix: "QUO",
      separator: "-",
      suffix: "",
      usePrefix: true,
      useSeparator: true,
      useSuffix: false
    },
    receipt: {
      automatic: true,
      nextNumber: 1,
      padding: 4,
      prefix: "REC",
      separator: "-",
      suffix: "",
      usePrefix: true,
      useSeparator: true,
      useSuffix: false
    },
    sales: {
      automatic: true,
      nextNumber: 1,
      padding: 4,
      prefix: "SAL",
      separator: "-",
      suffix: "",
      usePrefix: true,
      useSeparator: true,
      useSuffix: false
    }
  },
  customise: {
    documentTitles: {
      payment: "Payment Voucher",
      purchase: "Purchase",
      quotation: "Quotation",
      receipt: "Receipt Voucher",
      sales: "Tax Invoice"
    },
    printLanguage: "english",
    quotationCustomJobNo: false
  },
  printing: {
    addressMode: "billing_and_shipping",
    billToLabel: "",
    shipToLabel: "",
    customTerms: "",
    defaultTerms:
      defaultBillingGstDeclaration +
      "\n* Goods once sold will not be taken back unless agreed in writing.",
    documentTerms: {
      exportSales: "",
      purchase: "",
      quotation: "",
      sales: ""
    },
    letterhead: {
      addressColor: "#111827",
      addressFont: "Times New Roman",
      addressSize: 12,
      borderColor: "#9ca3af",
      companyColor: "#000000",
      companyFont: "Times New Roman",
      companySize: 32,
      contactSize: 11,
      headerHeightMm: 42,
      logoHeightMm: 24,
      logoLeftMm: 4,
      logoTopMm: 9,
      logoWidthMm: 28,
      taxSize: 11
    },
    printAccountNumber: true,
    printQrAccountDetails: true,
    printWithLogo: true,
    useCustomTerms: false
  }
};

export function formatDocumentNumber(settings: BillingDocumentNumberSettings) {
  const number = String(Math.max(1, settings.nextNumber)).padStart(
    Math.max(1, settings.padding),
    "0"
  );
  return `${settings.usePrefix ? settings.prefix : ""}${settings.useSeparator ? settings.separator : ""}${number}${settings.useSuffix ? settings.suffix : ""}`;
}

export function resolveBillingPrintTerms(
  settings: BillingSettings | undefined,
  kind: BillingTermsDocumentKind,
  invoiceTerms: string | null | undefined
) {
  const printing = settings?.printing ?? defaultBillingSettings.printing;
  const terms = invoiceTerms?.trim();

  if (!printing.useCustomTerms) return printing.defaultTerms;

  return (
    terms ||
    printing.documentTerms[kind].trim() ||
    printing.customTerms.trim() ||
    printing.defaultTerms
  );
}

export function resolveBillingPrintAddresses(
  printing: BillingSettings["printing"] | undefined,
  billingOnlyLabel = "Consignee (Bill to)"
) {
  const addressMode = printing?.addressMode ?? defaultBillingSettings.printing.addressMode;
  return {
    addressMode,
    billToLabel: printing?.billToLabel?.trim() ||
      (addressMode === "billing_only" ? billingOnlyLabel : "Buyer (Bill to)"),
    shipToLabel: printing?.shipToLabel?.trim() || "Buyer (Ship to)"
  };
}
