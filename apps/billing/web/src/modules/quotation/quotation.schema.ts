import { z } from "zod";

const decimalInput = z
  .union([z.string(), z.number()])
  .refine((value) => String(value).trim() !== "" && Number.isFinite(Number(value)), {
    message: "Enter a valid decimal value."
  });

export const quotationLineSchema = z.object({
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
  discount: z.string().trim().max(32).regex(/^(?:[0-9]+(?:\.[0-9]{1,2})?%?)?$/, "Enter an amount or a percentage, such as 2000 or 20%.").optional(),
  taxRate: decimalInput.refine((value) => Number(value) >= 0, {
    message: "Tax cannot be negative."
  }),
  unit: z.string().trim().min(1, "Unit is required."),
  unitId: z.number().int().positive("Select a persisted unit.")
});

export const quotationSchema = z.object({
  billingAddress: z.string(),
  billingAddressId: z.number().int().positive("Select a persisted billing address."),
  companyId: z.number().int().positive("Default Company is required."),
  currencyCode: z.string().trim().length(3),
  currencyId: z.number().int().positive("Currency is required."),
  customerEmail: z.string(),
  customerId: z.number().int().positive("Select a persisted customer."),
  customerName: z.string().trim().min(1, "Customer is required."),
  customerPhone: z.string(),
  date: z.iso.date("Quotation date is required."),
  financialYearId: z.number().int().positive("Financial Year is required."),
  items: z.array(quotationLineSchema),
  ledgerId: z.number().int().positive().nullable(),
  notes: z.string(),
  // Blank means "use the next configured number"; a value is a manual override.
  quotationNumber: z.string().trim().optional(),
  showDiscount: z.boolean().optional(),
  customJobNo: z.string().max(20000).optional(),
  finalDiscount: z.string().trim().max(32).regex(/^(?:[0-9]+(?:\.[0-9]{1,2})?%?)?$/, "Enter an amount or a percentage, such as 2000 or 20%.").optional(),
  roundOff: z.union([decimalInput, z.literal("")]).optional(),
  salesLedger: z.string(),
  shippingAddress: z.string(),
  shippingAddressId: z.number().int().positive("Select a persisted shipping address."),
  status: z.enum(["draft", "confirmed", "cancelled"]),
  taxType: z.enum(["cgst-sgst", "igst", "none"]),
  terms: z.string(),
  workOrderId: z.number().int().positive().nullable(),
  workOrderNo: z.string()
});
