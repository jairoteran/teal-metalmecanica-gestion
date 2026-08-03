// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GroqFinancialInterpreter } from "@/lib/ai/groq";

const interpretation = {
  transcript: "Gasté diez dólares en electrodos",
  selectedJobId: "9ae67f21-f94f-4bbb-b270-de9378843df0",
  detectedJobText: null,
  confidence: 0.95,
  requiresClarification: false,
  clarificationQuestions: [],
  movements: [{
    type: "expense",
    category: "Materiales",
    description: "Electrodos",
    amountCents: 1000,
    quantity: null,
    unit: null,
    paymentMethod: null,
    transactionDate: "2026-08-02",
    confidence: 0.95,
  }],
};

describe("intérprete financiero de Groq", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("solicita JSON financiero a GPT-OSS 120B", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ choices: [{ message: { content: JSON.stringify(interpretation) } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new GroqFinancialInterpreter("groq-key");
    const result = await provider.interpret({ transcript: interpretation.transcript, selectedJobId: interpretation.selectedJobId, today: "2026-08-02" });

    expect(result.movements[0].amountCents).toBe(1000);
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(request.model).toBe("openai/gpt-oss-120b");
    expect(request.response_format).toEqual({ type: "json_object" });
  });

  it("informa cuando falta la única clave requerida", async () => {
    const provider = new GroqFinancialInterpreter("");
    await expect(provider.interpret({ transcript: interpretation.transcript, selectedJobId: null, today: "2026-08-02" }))
      .rejects.toThrow("GROQ_INTERPRETATION_NOT_CONFIGURED");
  });
});
