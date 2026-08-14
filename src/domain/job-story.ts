import { z } from "zod";

export const paymentMethodSchema=z.enum(["cash","transfer","deposit","check","other"]);
export const organizedPaymentSchema=z.object({
  amountCents:z.number().int().positive(),
  date:z.string().date(),
  paymentMethod:paymentMethodSchema,
  description:z.string().trim().min(2).max(300),
});
export const organizedExtraSchema=z.object({
  amountCents:z.number().int().positive(),
  date:z.string().date(),
  description:z.string().trim().min(2).max(300),
});
export const organizedWorkerSchema=z.object({
  workerName:z.string().trim().min(2).max(160),
  description:z.string().trim().max(300),
  amountCents:z.number().int().positive(),
  agreedOn:z.string().date(),
  paid:z.boolean(),
  paidOn:z.string().date().nullable(),
  paymentMethod:paymentMethodSchema.nullable(),
}).superRefine((worker,context)=>{if(worker.paid&&(!worker.paidOn||!worker.paymentMethod))context.addIssue({code:"custom",message:"El pago del trabajador necesita fecha y forma de pago."});if(!worker.paid&&(worker.paidOn||worker.paymentMethod))context.addIssue({code:"custom",message:"Un pago pendiente no debe tener datos de pago."})});
export const organizedNewJobSchema=z.object({
  summary:z.string().trim().min(2).max(500),
  name:z.string().trim().min(2).max(160).nullable(),
  nameSuggestions:z.array(z.string().trim().min(2).max(160)).max(3),
  description:z.string().trim().max(2000).nullable(),
  location:z.string().trim().max(300).nullable(),
  agreedValueCents:z.number().int().positive().nullable(),
  estimatedCostCents:z.number().int().nonnegative().nullable(),
  advancePercent:z.number().int().min(10).max(100).nullable(),
  estimatedDeliveryDate:z.string().date().nullable(),
  payments:z.array(organizedPaymentSchema).max(20),
  extras:z.array(organizedExtraSchema).max(20),
  workers:z.array(organizedWorkerSchema).max(50),
  questions:z.array(z.string().trim().min(2).max(300)).max(5),
});

export type OrganizedNewJob=z.infer<typeof organizedNewJobSchema>;
