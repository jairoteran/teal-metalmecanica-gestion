// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from "vitest";
import { generateGeminiJson } from "@/lib/gemini";

describe("cliente de Gemini",()=>{
  beforeEach(()=>{process.env.GEMINI_API_KEY="test-key";delete process.env.GROQ_API_KEY;vi.restoreAllMocks()});
  it("usa el modelo alternativo cuando el principal está ocupado",async()=>{
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(Response.json({error:{status:"UNAVAILABLE"}},{status:503}))
      .mockResolvedValueOnce(Response.json({candidates:[{content:{parts:[{text:'{"ok":true}'}]}}]}));
    vi.stubGlobal("fetch",fetchMock);
    await expect(generateGeminiJson({systemPrompt:"Ordena",userText:"Datos"})).resolves.toEqual({ok:true});
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("gemini-3.5-flash");
  });
  it("usa Groq cuando los dos modelos de Gemini están ocupados",async()=>{
    process.env.GROQ_API_KEY="groq-test-key";
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(Response.json({error:{status:"UNAVAILABLE"}},{status:503}))
      .mockResolvedValueOnce(Response.json({error:{status:"UNAVAILABLE"}},{status:503}))
      .mockResolvedValueOnce(Response.json({choices:[{message:{content:'{"ok":true}'}}]}));
    vi.stubGlobal("fetch",fetchMock);
    await expect(generateGeminiJson({systemPrompt:"Ordena",userText:"Datos"})).resolves.toEqual({ok:true});
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[2][0])).toBe("https://api.groq.com/openai/v1/chat/completions");
  });
  it("no oculta una clave inválida de Gemini usando Groq",async()=>{
    process.env.GROQ_API_KEY="groq-test-key";
    const fetchMock=vi.fn().mockResolvedValueOnce(Response.json({error:{status:"UNAUTHENTICATED"}},{status:401}));
    vi.stubGlobal("fetch",fetchMock);
    await expect(generateGeminiJson({systemPrompt:"Ordena",userText:"Datos"})).rejects.toThrow("GEMINI_401_UNAUTHENTICATED");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
