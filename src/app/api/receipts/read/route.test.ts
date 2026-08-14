// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from "vitest";

vi.mock("@/lib/auth",()=>({getCurrentUser:vi.fn().mockResolvedValue({id:"00000000-0000-4000-8000-000000000001",name:"Prueba",role:"admin",demo:true})}));
import { POST } from "@/app/api/receipts/read/route";

describe("lectura automática de comprobantes",()=>{
  beforeEach(()=>{process.env.GEMINI_API_KEY="test-key";vi.restoreAllMocks()});
  it("devuelve un borrador financiero sin guardar movimientos",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({candidates:[{content:{parts:[{text:JSON.stringify({documentType:"invoice",issuer:"Ferretería Central",date:"2026-08-02",amountCents:4580,reference:"FAC-123",description:"Compra de electrodos",confidence:.92})}]}}]})));
    const form=new FormData();form.append("receipt",new File([new Uint8Array([1,2,3])],"factura.jpg",{type:"image/jpeg"}));
    const response=await POST(new Request("http://localhost/api/receipts/read",{method:"POST",body:form})),body=await response.json();
    expect(response.status).toBe(200);expect(body.amountCents).toBe(4580);expect(body.issuer).toBe("Ferretería Central");
  });
  it("rechaza archivos que no son imágenes compatibles",async()=>{
    const form=new FormData();form.append("receipt",new File([new Uint8Array([1])],"factura.pdf",{type:"application/pdf"}));
    const response=await POST(new Request("http://localhost/api/receipts/read",{method:"POST",body:form}));expect(response.status).toBe(400);
  });
});
