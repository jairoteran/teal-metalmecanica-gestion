// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from "vitest";

const mocks=vi.hoisted(()=>({
  transcribe:vi.fn(),
  interpret:vi.fn(),
}));

vi.mock("@/lib/auth",()=>({getCurrentUser:vi.fn().mockResolvedValue({id:"00000000-0000-4000-8000-000000000001",name:"Prueba",role:"admin",demo:true})}));
vi.mock("@/lib/supabase/server",()=>({createServerSupabaseClient:vi.fn().mockResolvedValue(null)}));
vi.mock("@/lib/ai/groq",()=>({
  GroqSpeechToTextProvider:class{transcribe=mocks.transcribe},
  GroqFinancialInterpreter:class{interpret=mocks.interpret},
}));

import { POST } from "@/app/api/voice/interpret/route";

const result={transcript:"Gasté diez dólares",selectedJobId:null,detectedJobText:null,confidence:.9,requiresClarification:false,clarificationQuestions:[],movements:[{type:"expense",category:"Otros",description:"Gasto",amountCents:1000,quantity:null,unit:null,paymentMethod:"cash",transactionDate:null,confidence:.9}]};

describe("envío de audio",()=>{
  beforeEach(()=>{mocks.transcribe.mockReset().mockResolvedValue({text:"Gasté diez dólares"});mocks.interpret.mockReset().mockResolvedValue(result)});

  it("acepta la grabación WebM con Opus que produce Chrome",async()=>{
    const form=new FormData();form.append("audio",new File([new Uint8Array([1,2,3])],"nota.webm",{type:"audio/webm;codecs=opus"}));
    const response=await POST(new Request("http://localhost/api/voice/interpret",{method:"POST",body:form}));
    expect(response.status).toBe(200);expect(mocks.transcribe).toHaveBeenCalledOnce();
  });

  it("normaliza un M4A aunque el navegador no informe el tipo",async()=>{
    const form=new FormData();form.append("audio",new File([new Uint8Array([1,2,3])],"nota.m4a",{type:""}));
    const response=await POST(new Request("http://localhost/api/voice/interpret",{method:"POST",body:form}));
    expect(response.status).toBe(200);expect((mocks.transcribe.mock.calls[0][0] as Blob).type).toBe("audio/mp4");
  });
});
