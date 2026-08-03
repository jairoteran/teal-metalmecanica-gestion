import { describe, expect, it } from "vitest";
import { movementIdempotencyKeys, validateInterpretation, voiceInterpretationSchema } from "./voice";
const job="11111111-1111-4111-8111-111111111111";
const movement={type:"expense" as const,category:"Materiales",description:"Tubos",amountCents:18000,quantity:12,unit:"tubos",paymentMethod:null,transactionDate:null,confidence:.92};
describe("interpretación de voz",()=>{
  it("valida y divide un audio en varios movimientos",()=>{const parsed=voiceInterpretationSchema.parse({transcript:"Recibí 500 y gasté 180 en tubos",selectedJobId:job,detectedJobText:"cubierta",confidence:.9,requiresClarification:false,clarificationQuestions:[],movements:[{...movement,type:"income",category:null,description:"Anticipo",amountCents:50000},movement]});expect(parsed.movements).toHaveLength(2)});
  it("detecta trabajo y valores faltantes con reglas propias",()=>{const parsed=validateInterpretation({transcript:"Gasté en tubos",selectedJobId:null,detectedJobText:null,confidence:.9,requiresClarification:false,clarificationQuestions:[],movements:[{...movement,amountCents:null,category:null}]});expect(parsed.requiresClarification).toBe(true);expect(parsed.clarificationQuestions.join(" ")).toContain("trabajo");expect(parsed.clarificationQuestions.join(" ")).toContain("categoría")});
  it("rechaza importes no enteros o negativos",()=>{expect(()=>voiceInterpretationSchema.parse({transcript:"gasto",selectedJobId:job,detectedJobText:null,confidence:1,requiresClarification:false,clarificationQuestions:[],movements:[{...movement,amountCents:-2}]})).toThrow()});
  it("genera claves de duplicado deterministas y distintas",()=>expect(movementIdempotencyKeys("audio-1",3)).toEqual(["audio-1:0","audio-1:1","audio-1:2"]));
});
