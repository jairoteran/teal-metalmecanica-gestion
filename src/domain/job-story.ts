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
export const organizedJobStorySchema=z.object({
  summary:z.string().trim().min(2).max(500),
  statedAgreedCents:z.number().int().nonnegative().nullable(),
  payments:z.array(organizedPaymentSchema).max(20),
  extras:z.array(organizedExtraSchema).max(20),
  questions:z.array(z.string().trim().min(2).max(300)).max(5),
}).refine(value=>value.payments.length>0||value.extras.length>0||value.questions.length>0,{message:"No se encontraron datos para registrar."});

export type OrganizedJobStory=z.infer<typeof organizedJobStorySchema>;

