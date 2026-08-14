import { describe, expect, it } from "vitest";
import { calculateFinancials, decimalToCents } from "./finance";

describe("cálculos financieros deterministas",()=>{
  it("suma solo ingresos y gastos confirmados",()=>{const r=calculateFinancials({agreedValueCents:100000,budgetCents:60000,incomes:[{amountCents:50000,status:"confirmed"},{amountCents:30000,status:"pending"}],expenses:[{amountCents:20000,status:"confirmed"},{amountCents:9000,status:"voided"}]});expect(r).toMatchObject({totalReceivedCents:50000,totalSpentCents:20000,receivableBalanceCents:50000,availableCashCents:30000,actualProfitCents:30000,projectedProfitCents:80000,estimatedProfitCents:40000,budgetUsagePercent:33.33})});
  it("acepta sobrepago como saldo por cobrar negativo",()=>{const r=calculateFinancials({agreedValueCents:10000,budgetCents:null,incomes:[{amountCents:12000,status:"confirmed"}],expenses:[]});expect(r.receivableBalanceCents).toBe(-2000);expect(r.estimatedProfitCents).toBeNull();expect(r.budgetUsagePercent).toBeNull()});
  it("aplica devoluciones y reversos sin borrar historial",()=>{const r=calculateFinancials({agreedValueCents:50000,budgetCents:30000,incomes:[{amountCents:30000,status:"confirmed"},{amountCents:5000,status:"confirmed",reversed:true}],expenses:[{amountCents:10000,status:"confirmed"},{amountCents:2000,status:"confirmed",reversed:true}]});expect(r.totalReceivedCents).toBe(25000);expect(r.totalSpentCents).toBe(8000)});
  it("suma trabajos extras al precio antes de calcular lo que falta cobrar",()=>{const initialPrice=752000,extras=40000,r=calculateFinancials({agreedValueCents:initialPrice+extras,budgetCents:null,incomes:[{amountCents:350000,status:"confirmed"},{amountCents:160000,status:"confirmed"},{amountCents:110000,status:"confirmed"}],expenses:[]});expect(r.totalReceivedCents).toBe(620000);expect(r.receivableBalanceCents).toBe(172000)});
  it.each([["20",2000],["20,5",2050],["$1.250,50",125050],["0,01",1]])("convierte %s a centavos",(text,cents)=>expect(decimalToCents(text)).toBe(cents));
  it.each(["-1","1,234","abc","1.2.3"])("rechaza dinero inválido %s",text=>expect(()=>decimalToCents(text)).toThrow());
});
