import { z } from "zod";

export type InsightJob={name:string;status:string;agreedCents:number;receivedCents:number;spentCents:number;budgetCents:number|null;startDate:string|null;due:string|null};
export type InsightMovement={type:"income"|"expense";label:string;amountCents:number;status:"pending"|"confirmed"|"voided";hasReceipt:boolean};

export const financialInsightSchema=z.object({
  summary:z.string().trim().min(5).max(320),
  insights:z.array(z.object({
    level:z.enum(["warning","attention","good"]),
    title:z.string().trim().min(3).max(90),
    detail:z.string().trim().min(5).max(260),
  })).min(1).max(6),
});

export type FinancialInsight=z.infer<typeof financialInsightSchema>;

export function buildLocalInsights(jobs:InsightJob[],movements:InsightMovement[],today:string):FinancialInsight{
  const confirmed=movements.filter(item=>item.status==="confirmed");
  const received=confirmed.filter(item=>item.type==="income").reduce((sum,item)=>sum+item.amountCents,0);
  const spent=confirmed.filter(item=>item.type==="expense").reduce((sum,item)=>sum+item.amountCents,0);
  const balance=jobs.reduce((sum,job)=>sum+Math.max(job.agreedCents-job.receivedCents,0),0);
  const active=jobs.filter(job=>job.status==="En curso"),insights:FinancialInsight["insights"]=[];
  const withoutAdvance=active.filter(job=>job.receivedCents===0),withoutBudget=active.filter(job=>!job.budgetCents),overBudget=active.filter(job=>job.budgetCents&&job.spentCents>job.budgetCents);
  const overdue=active.filter(job=>job.due&&job.due<today&&job.agreedCents>job.receivedCents);
  const withoutReceipt=confirmed.filter(item=>item.type==="expense"&&!item.hasReceipt),pending=movements.filter(item=>item.status==="pending");

  if(!jobs.length)insights.push({level:"attention",title:"Registra el primer trabajo",detail:"Todavía no hay trabajos para analizar. Agrega el precio, los pagos recibidos y cuánto piensas gastar."});
  if(withoutAdvance.length)insights.push({level:"warning",title:"Trabajos sin anticipo",detail:`Hay ${withoutAdvance.length} trabajo${withoutAdvance.length===1?"":"s"} en curso sin dinero recibido. Revisa si realmente deben haber comenzado.`});
  if(withoutBudget.length)insights.push({level:"attention",title:"Falta anotar lo que piensas gastar",detail:`Anota los materiales y otros pagos previstos en ${withoutBudget.length} trabajo${withoutBudget.length===1?"":"s"} para saber cuánto podría quedar.`});
  if(overBudget.length)insights.push({level:"warning",title:"Se gastó más de lo esperado",detail:`Revisa ${overBudget.map(job=>job.name).slice(0,3).join(", ")}; ya salió más dinero del que pensabas gastar.`});
  if(overdue.length)insights.push({level:"warning",title:"Cobros posiblemente atrasados",detail:`Hay ${overdue.length} trabajo${overdue.length===1?"":"s"} con fecha de entrega vencida y saldo pendiente.`});
  if(spent>received)insights.push({level:"warning",title:"Salió más dinero del que entró",detail:`Los gastos superan el dinero recibido por $${((spent-received)/100).toFixed(2)}.`});
  if(withoutReceipt.length)insights.push({level:"attention",title:"Faltan comprobantes",detail:`Hay ${withoutReceipt.length} gasto${withoutReceipt.length===1?"":"s"} confirmado${withoutReceipt.length===1?"":"s"} sin foto o comprobante.`});
  if(pending.length)insights.push({level:"attention",title:"Movimientos pendientes",detail:`Revisa ${pending.length} movimiento${pending.length===1?"":"s"} que todavía no consta${pending.length===1?"":"n"} como confirmado${pending.length===1?"":"s"}.`});
  if(!insights.length)insights.push({level:"good",title:"El control está al día",detail:"No encontramos anticipos, presupuestos, cobros o comprobantes pendientes de revisión."});

  return{summary:jobs.length?`Han entrado $${(received/100).toFixed(2)}, se han gastado $${(spent/100).toFixed(2)} y faltan por cobrar $${(balance/100).toFixed(2)}.`:"Agrega información real para recibir recomendaciones sobre gastos, cobros y ganancias.",insights:insights.slice(0,6)};
}
