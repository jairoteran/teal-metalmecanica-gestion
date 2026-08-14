// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from "vitest";
import { generateGeminiJson } from "@/lib/gemini";

describe("cliente de Gemini",()=>{
  beforeEach(()=>{process.env.GEMINI_API_KEY="test-key";vi.restoreAllMocks()});
  it("usa el modelo alternativo cuando el principal está ocupado",async()=>{
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(Response.json({error:{status:"UNAVAILABLE"}},{status:503}))
      .mockResolvedValueOnce(Response.json({candidates:[{content:{parts:[{text:'{"ok":true}'}]}}]}));
    vi.stubGlobal("fetch",fetchMock);
    await expect(generateGeminiJson({systemPrompt:"Ordena",userText:"Datos"})).resolves.toEqual({ok:true});
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("gemini-3.5-flash");
  });
});
