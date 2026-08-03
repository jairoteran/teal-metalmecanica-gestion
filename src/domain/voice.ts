import { z } from "zod";

export const voiceMovementSchema = z.object({
  type: z.enum(["income", "expense"]),
  category: z.string().nullable(),
  description: z.string().trim().min(1).max(500),
  amountCents: z.number().int().positive().nullable(),
  quantity: z.number().positive().nullable(),
  unit: z.string().max(40).nullable(),
  paymentMethod: z.enum(["cash", "transfer", "deposit", "check", "other"]).nullable(),
  transactionDate: z.string().date().nullable(),
  confidence: z.number().min(0).max(1),
});

export const voiceInterpretationSchema = z.object({
  registrationId: z.string().uuid().optional(),
  interpretationId: z.string().uuid().optional(),
  transcript: z.string().trim().min(1),
  selectedJobId: z.string().uuid().nullable(),
  detectedJobText: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  requiresClarification: z.boolean(),
  clarificationQuestions: z.array(z.string()).max(8),
  movements: z.array(voiceMovementSchema).min(1).max(12),
});

export type VoiceInterpretation = z.infer<typeof voiceInterpretationSchema>;
export type TranscriptionOptions = { language: "es"; model: "whisper-large-v3" };
export type TranscriptionResult = { text: string; providerRequestId?: string };
export interface SpeechToTextProvider { transcribe(audio: Blob, options: TranscriptionOptions): Promise<TranscriptionResult>; }
export interface FinancialTextInterpreter { interpret(input: { transcript: string; selectedJobId: string | null; today: string }): Promise<VoiceInterpretation>; }

export function validateInterpretation(value: unknown): VoiceInterpretation {
  const parsed = voiceInterpretationSchema.parse(value);
  const missing = parsed.movements.some((m) => !m.amountCents || (m.type === "expense" && !m.category));
  const needsJob = !parsed.selectedJobId;
  return {
    ...parsed,
    requiresClarification: parsed.requiresClarification || missing || needsJob,
    clarificationQuestions: [...new Set([
      ...parsed.clarificationQuestions,
      ...(needsJob ? ["¿A qué trabajo corresponde este movimiento?"] : []),
      ...(missing ? ["Completa el valor y la categoría de cada gasto."] : []),
    ])],
  };
}

export function movementIdempotencyKeys(base: string, count: number) {
  if (!base || count < 0 || !Number.isInteger(count)) throw new Error("Clave de idempotencia inválida");
  return Array.from({ length: count }, (_, index) => `${base}:${index}`);
}
