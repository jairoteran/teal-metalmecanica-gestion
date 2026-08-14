import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadJobsWorkspace,loadMovements } from "@/lib/data";
import { buildLocalInsights,financialInsightSchema } from "@/domain/financial-insights";
import { todayEcuador } from "@/lib/utils";
import { generateGeminiJson } from "@/lib/gemini";

const systemPrompt=`Eres un asistente de control financiero para una pequeña metalmecánica familiar de Ecuador. Analiza exclusivamente los datos entregados. No inventes valores, clientes ni hechos. Escribe en español muy sencillo para una persona con poca experiencia tecnológica. Detecta pagos iniciales faltantes, saldos por cobrar, trabajos donde no anotaron cuánto piensan gastar, gastos mayores a lo esperado, falta de comprobantes y datos incompletos. Diferencia el dinero que queda disponible de la posible ganancia. Evita términos técnicos como costo calculado, presupuesto interno o flujo de caja. No des asesoría tributaria, legal ni de inversión. Devuelve únicamente JSON con esta forma: {"summary":"resumen breve","insights":[{"level":"warning|attention|good","title":"título claro","detail":"acción concreta"}]}. Entrega entre 1 y 6 recomendaciones, priorizando lo más importante.`;

export async function POST(){
  const requestId=crypto.randomUUID(),user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"No autorizado",requestId},{status:401});
  const[{jobs},movements]=await Promise.all([loadJobsWorkspace(),loadMovements()]),today=todayEcuador();
  const movementFacts=movements.map(item=>({type:item.type,label:item.movementLabel,amountCents:item.amountCents,status:item.status,hasReceipt:item.receipts.length>0}));
  const local=buildLocalInsights(jobs,movementFacts,today),hasAiProvider=Boolean(process.env.GEMINI_API_KEY||process.env.GROQ_API_KEY);
  if(!hasAiProvider)return NextResponse.json({...local,source:"local",generatedAt:new Date().toISOString(),requestId});
  const expensesByCategory=new Map<string,number>();
  for(const movement of movements)if(movement.type==="expense"&&movement.status==="confirmed")expensesByCategory.set(movement.movementLabel,(expensesByCategory.get(movement.movementLabel)??0)+movement.amountCents);
  const facts={date:today,jobs:jobs.map(job=>({name:job.name,status:job.status,price:job.agreedCents/100,received:job.receivedCents/100,spent:job.spentCents/100,estimatedCost:job.budgetCents===null?null:job.budgetCents/100,balance:Math.max(job.agreedCents-job.receivedCents,0)/100,startDate:job.startDate,deliveryDate:job.due})),expensesByCategory:Object.fromEntries([...expensesByCategory].map(([name,value])=>[name,value/100])),pendingMovements:movements.filter(item=>item.status==="pending").length,confirmedExpensesWithoutReceipt:movements.filter(item=>item.type==="expense"&&item.status==="confirmed"&&!item.receipts.length).length};
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20_000);
  try{
    const insight=financialInsightSchema.parse(await generateGeminiJson({systemPrompt,userText:JSON.stringify(facts),temperature:.1,maxOutputTokens:900,signal:controller.signal}));
    return NextResponse.json({...insight,source:"ai",generatedAt:new Date().toISOString(),requestId});
  }catch(error){console.error("[insights]",{requestId,code:error instanceof Error?error.message:"UNKNOWN"});return NextResponse.json({...local,source:"local",generatedAt:new Date().toISOString(),requestId})}
  finally{clearTimeout(timeout)}
}
