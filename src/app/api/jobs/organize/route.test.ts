// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from "vitest";

vi.mock("@/lib/auth",()=>({getCurrentUser:vi.fn().mockResolvedValue({id:"00000000-0000-4000-8000-000000000001",name:"Margarita",role:"admin"})}));
import { POST } from "@/app/api/jobs/organize/route";

describe("creación de trabajos escritos con IA",()=>{
  beforeEach(()=>{process.env.GEMINI_API_KEY="test-key";vi.restoreAllMocks()});
  it("ordena el trabajo nuevo, varios anticipos y extras",async()=>{
    const organized={summary:"Trabajo nuevo con tres anticipos, trabajos extras y mano de obra.",name:"Trabajo del parque",nameSuggestions:["Obra metálica del parque"],description:null,location:"Parque central",agreedValueCents:752000,estimatedCostCents:null,advancePercent:null,estimatedDeliveryDate:null,payments:[{amountCents:350000,date:"2026-08-01",paymentMethod:"cash",description:"Primer anticipo"},{amountCents:160000,date:"2026-08-05",paymentMethod:"transfer",description:"Segundo anticipo"},{amountCents:110000,date:"2026-08-10",paymentMethod:"cash",description:"Tercer anticipo"}],extras:[{amountCents:40000,date:"2026-08-12",description:"Dos trabajos extras en el parque"}],workers:[{workerName:"Pedro Pérez",dailyRateCents:2000,daysWorked:10,paid:false}],questions:[]};
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({candidates:[{content:{parts:[{text:JSON.stringify(organized)}]}}]})));
    const request=new Request("http://localhost/api/jobs/organize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:"El trabajo fue acordado en 7520. Recibimos tres anticipos, se hicieron dos trabajos extras por 400 y Pedro cobrará 200 por soldadura.",client:{id:"00000001-0000-4000-8000-000000000000",name:"Cliente"}})});
    const response=await POST(request),body=await response.json();
    expect(response.status).toBe(200);
    expect(body.name).toBe("Trabajo del parque");
    expect(body.payments.reduce((sum:number,item:{amountCents:number})=>sum+item.amountCents,0)).toBe(620000);
    expect(body.extras[0].amountCents).toBe(40000);
    expect(body.workers[0].workerName).toBe("Pedro Pérez");
    expect(body.workers[0].dailyRateCents*body.workers[0].daysWorked).toBe(20000);
    expect(body.agreedValueCents+body.extras[0].amountCents-620000).toBe(172000);
  });
});
