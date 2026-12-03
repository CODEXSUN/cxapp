import { z } from "zod";

const decimalInput = z
  .union([z.string(), z.number()])
  .refine((value) => String(value).trim() !== "" && Number.isFinite(Number(value)), {
    message: "Enter a valid decimal value."
  });

export const purchaseLineSchema = z.object({
  colour: z.string(),
  colourId: z.number().int().positive().nullable(),
  dcNo: z.string(),
  description: z.string().trim(),
  productTypeName: z.string().optional(),
  hsnCode: z.string(),
  hsnCodeId: z.number().int().positive().nullable(),
  poNo: z.string(),
  productId: z.number().int().positive().nullable(),
  productName: z.string(),
  quantity: decimalInput.refine((value) => Number(value) > 0, {
    message: "Quantity must be greater than zero."
  }),
  rate: decimalInput.refine((value) => Number(value) >= 0, {
    message: "Rate cannot be negative."
  }),
  size: z.string(),
  sizeId: z.number().int().positive().nullable(),
  taxId: z.number().int().positive().nullable(),
  taxRate: decimalInput.refine((value) => Number(value) >= 0, {
    message: "Tax cannot be negative."
  }),
  unit: z.string().trim().min(1, "Unit is required."),
  unitId: z.number().int().positive("Select a persisted unit.")
});

export const purchaseSchema = z.object({
  billingAddress: z.string(),
  billingAddressId: z.number().int().positive("Select a persisted billing address."),
  companyId: z.number().int().positive("Default Company is required."),
  currencyCode: z.string().trim().length(3),
  currencyId: z.number().int().positive("Currency is required."),
  einvoice: z.object({
    ackDate: z.string(),
    ackNo: z.string(),
    irn: z.string(),
    signedQr: z.string()
  }),
  eway: z.object({
    billDate: z.union([z.iso.date(), z.literal("")]),
    billNo: z.string(),
    transport: z.string(),
    vehicleNo: z.string()
  }),
  supplierEmail: z.string(),
  supplierId: z.number().int().positive("Select a persisted supplier."),
  supplierName: z.string().trim().min(1, "Supplier is required."),
  supplierPhone: z.string(),
  supplierBillDate: z.union([z.iso.date(), z.literal("")]).optional(),
  supplierBillNo: z.string().optional(),
  issuedOn: z.iso.date("Purchase date is required."),
  financialYearId: z.number().int().positive("Financial Year is required."),
  items: z.array(purchaseLineSchema),
  ledgerId: z.number().int().positive().nullable(),
  notes: z.string(),
  // Blank means "use the next configured number"; a value is a manual override.
  invoiceNumber: z.string().trim().optional(),
  roundOff: z.union([decimalInput, z.literal("")]).optional(),
  salesLedger: z.string(),
  shippingAddress: z.string(),
  shippingAddressId: z.number().int().positive("Select a persisted shipping address."),
  status: z.enum(["draft", "confirmed", "cancelled"]),
  taxType: z.enum(["cgst-sgst", "igst"]),
  terms: z.string(),
  customJobNo: z.string().max(20000).optional(),
  workOrderId: z.number().int().positive().nullable(),
  workOrderNo: z.string()
});
