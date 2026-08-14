import { describe,expect,it } from "vitest";
import { buildLocalInsights } from "./financial-insights";

describe("recomendaciones financieras",()=>{
  it("detecta un trabajo iniciado sin anticipo ni costo calculado",()=>{
    const result=buildLocalInsights([{name:"Portón",status:"En curso",agreedCents:100000,receivedCents:0,spentCents:10000,budgetCents:null,startDate:null,due:null}],[],"2026-08-11");
    expect(result.insights.map(item=>item.title)).toEqual(expect.arrayContaining(["Trabajos sin anticipo","Falta anotar lo que piensas gastar"]));
  });
  it("avisa cuando faltan comprobantes",()=>{
    const result=buildLocalInsights([], [{type:"expense",label:"Materiales",amountCents:2500,status:"confirmed",hasReceipt:false}],"2026-08-11");
    expect(result.insights.some(item=>item.title==="Faltan comprobantes")).toBe(true);
  });
});
