import { z } from "zod";

export const receiptReadingSchema=z.object({
  documentType:z.enum(["invoice","transfer","deposit","check","receipt","other"]),
  issuer:z.string().trim().max(180).nullable(),
  date:z.string().date().nullable(),
  amountCents:z.number().int().positive().nullable(),
  reference:z.string().trim().max(120).nullable(),
  description:z.string().trim().max(500).nullable(),
  confidence:z.number().min(0).max(1),
});
export type ReceiptReading=z.infer<typeof receiptReadingSchema>;
