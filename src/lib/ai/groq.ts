import {
  validateInterpretation,
  type FinancialTextInterpreter,
  type SpeechToTextProvider,
  type TranscriptionOptions,
  type TranscriptionResult,
  type VoiceInterpretation,
} from "@/domain/voice";
import { audioFileName } from "@/lib/audio";

const FINANCIAL_SYSTEM_PROMPT = `Interpreta notas de voz financieras de una metalmecánica ecuatoriana. Devuelve únicamente JSON.
No inventes trabajo, valor, categoría ni fecha. Los importes deben ser centavos enteros en amountCents. paymentMethod solo puede ser cash, transfer, deposit, check, other o null.
Cada ingreso o gasto va como movimiento independiente. expense requiere category. Usa fechas YYYY-MM-DD.
Esquema: {"transcript":"", "selectedJobId":null, "detectedJobText":null, "confidence":0,
"requiresClarification":false,"clarificationQuestions":[],"movements":[{"type":"income|expense","category":null,
"description":"","amountCents":null,"quantity":null,"unit":null,"paymentMethod":null,"transactionDate":null,"confidence":0}]}`;

export class GroqSpeechToTextProvider implements SpeechToTextProvider {
  constructor(private readonly apiKey = process.env.GROQ_API_KEY) {}
  async transcribe(audio: Blob, options: TranscriptionOptions): Promise<TranscriptionResult> {
    if (!this.apiKey) throw new Error("GROQ_NOT_CONFIGURED");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    const form = new FormData();
    form.append("file", audio, audioFileName(audio.type));
    form.append("model", options.model);
    form.append("language", options.language);
    form.append("response_format", "json");
    try {
      const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST", headers: { Authorization: `Bearer ${this.apiKey}` }, body: form, signal: controller.signal,
      });
      if (!response.ok) throw new Error(`GROQ_${response.status}`);
      const data = await response.json() as { text?: string; x_groq?: { id?: string } };
      if (!data.text) throw new Error("GROQ_EMPTY_TRANSCRIPT");
      return { text: data.text, providerRequestId: data.x_groq?.id };
    } finally { clearTimeout(timeout); }
  }
}

export class GroqFinancialInterpreter implements FinancialTextInterpreter {
  constructor(
    private readonly apiKey = process.env.GROQ_API_KEY,
    private readonly model = process.env.GROQ_INTERPRETATION_MODEL ?? "openai/gpt-oss-120b",
  ) {}

  async interpret(input: { transcript: string; selectedJobId: string | null; today: string }): Promise<VoiceInterpretation> {
    if (!this.apiKey) throw new Error("GROQ_INTERPRETATION_NOT_CONFIGURED");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          response_format: { type: "json_object" },
          reasoning_effort: "low",
          temperature: 0,
          messages: [
            { role: "system", content: FINANCIAL_SYSTEM_PROMPT },
            { role: "user", content: JSON.stringify(input) },
          ],
        }),
      });
      if (!response.ok) throw new Error(`GROQ_INTERPRETATION_${response.status}`);
      const result = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = result.choices?.[0]?.message?.content;
      if (!content) throw new Error("GROQ_INTERPRETATION_EMPTY_RESPONSE");
      return validateInterpretation(JSON.parse(content));
    } finally {
      clearTimeout(timeout);
    }
  }
}
