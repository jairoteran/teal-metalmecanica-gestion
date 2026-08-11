import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadJobsWorkspace,loadMovements } from "@/lib/data";
import { buildLocalInsights,financialInsightSchema } from "@/domain/financial-insights";
import { todayEcuador } from "@/lib/utils";

const systemPrompt=`Eres un asistente de control financiero para una pequeña metalmecánica familiar de Ecuador. Analiza exclusivamente los datos entregados. No inventes valores, clientes ni hechos. Escribe en español sencillo para una persona con poca experiencia tecnológica. Detecta anticipos faltantes, saldos por cobrar, trabajos sin costo calculado, exceso de gastos, falta de comprobantes y datos incompletos. Diferencia dinero disponible de ganancia proyectada. No des asesoría tributaria, legal ni de inversión. Devuelve únicamente JSON con esta forma: {"summary":"resumen breve","insights":[{"level":"warning|attention|good","title":"título claro","detail":"acción concreta"}]}. Entrega entre 1 y 6 recomendaciones, priorizando lo más importante.`;

export async function POST(){
  const requestId=crypto.randomUUID(),user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"No autorizado",requestId},{status:401});
  const[{jobs},movements]=await Promise.all([loadJobsWorkspace(),loadMovements()]),today=todayEcuador();
  const movementFacts=movements.map(item=>({type:item.type,label:item.movementLabel,amountCents:item.amountCents,status:item.status,hasReceipt:item.receipts.length>0}));
  const local=buildLocalInsights(jobs,movementFacts,today),key=process.env.GROQ_API_KEY;
  if(!key)return NextResponse.json({...local,source:"local",generatedAt:new Date().toISOString(),requestId});
  const expensesByCategory=new Map<string,number>();
  for(const movement of movements)if(movement.type==="expense"&&movement.status==="confirmed")expensesByCategory.set(movement.movementLabel,(expensesByCategory.get(movement.movementLabel)??0)+movement.amountCents);
  const facts={date:today,jobs:jobs.map(job=>({name:job.name,status:job.status,price:job.agreedCents/100,received:job.receivedCents/100,spent:job.spentCents/100,estimatedCost:job.budgetCents===null?null:job.budgetCents/100,balance:Math.max(job.agreedCents-job.receivedCents,0)/100,startDate:job.startDate,deliveryDate:job.due})),expensesByCategory:Object.fromEntries([...expensesByCategory].map(([name,value])=>[name,value/100])),pendingMovements:movements.filter(item=>item.status==="pending").length,confirmedExpensesWithoutReceipt:movements.filter(item=>item.type==="expense"&&item.status==="confirmed"&&!item.receipts.length).length};
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20_000);
  try{
    const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",signal:controller.signal,headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:"openai/gpt-oss-20b",response_format:{type:"json_object"},reasoning_effort:"low",temperature:.1,max_completion_tokens:900,messages:[{role:"system",content:systemPrompt},{role:"user",content:JSON.stringify(facts)}]})});
    if(!response.ok)throw new Error(`GROQ_INSIGHTS_${response.status}`);
    const body=await response.json() as{choices?:Array<{message?:{content?:string}}>},content=body.choices?.[0]?.message?.content;
    if(!content)throw new Error("GROQ_INSIGHTS_EMPTY");
    const insight=financialInsightSchema.parse(JSON.parse(content));
    return NextResponse.json({...insight,source:"ai",generatedAt:new Date().toISOString(),requestId});
  }catch(error){console.error("[insights]",{requestId,code:error instanceof Error?error.message:"UNKNOWN"});return NextResponse.json({...local,source:"local",generatedAt:new Date().toISOString(),requestId})}
  finally{clearTimeout(timeout)}
}
