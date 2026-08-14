"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decimalToCents } from "@/domain/finance";
import { organizedNewJobSchema } from "@/domain/job-story";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { todayEcuador } from "@/lib/utils";

export type ActionResult={ok:boolean;error?:string};
const missingBusinessTables=(error:{code?:string}|null)=>error?.code==="PGRST205"||error?.code==="42P01";

const jobSchema=z.object({
  clientId:z.string().uuid(),name:z.string().trim().min(2).max(160),description:z.string().trim().max(2000),
  agreed:z.string(),budget:z.string(),advancePercent:z.coerce.number().int().min(10).max(100),paymentMethod:z.enum(["cash","transfer","deposit","check","other"]),
  startDate:z.string().date(),deliveryDate:z.string().date(),
}).refine(data=>data.deliveryDate>=data.startDate,{message:"La entrega no puede ser anterior al inicio",path:["deliveryDate"]});

export async function createJobAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  await requireUser("admin");const parsed=jobSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Revisa los campos obligatorios y los valores."};
  try{
    const agreed=decimalToCents(parsed.data.agreed||"0"),budget=parsed.data.budget?decimalToCents(parsed.data.budget):null;if(agreed<=0)return{ok:false,error:"El valor acordado debe ser mayor que cero."};
    const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
    const code=`TRA-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,4).toUpperCase()}`;
    const{error}=await supabase.rpc("create_job_with_advance",{p_code:code,p_client_id:parsed.data.clientId,p_name:parsed.data.name,p_description:parsed.data.description,p_agreed_cents:agreed,p_budget_cents:budget,p_advance_percent:parsed.data.advancePercent,p_advance_date:parsed.data.startDate,p_delivery_date:parsed.data.deliveryDate,p_payment_method:parsed.data.paymentMethod});
    if(error){if(error.code==="PGRST202"||error.code==="42883")return{ok:false,error:"Falta aplicar la migración 004 en Supabase."};throw error}
  }catch{return{ok:false,error:"No se pudo guardar. Verifica los valores e inténtalo otra vez."}}
  revalidatePath("/trabajos");return{ok:true};
}

export async function completeJobAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  await requireUser("admin");const parsed=z.object({jobId:z.string().uuid(),completionDate:z.string().date()}).safeParse(Object.fromEntries(form));if(!parsed.success)return{ok:false,error:"Revisa la fecha de entrega."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};const{error}=await supabase.rpc("complete_job_and_create_receivable",{p_job_id:parsed.data.jobId,p_completion_date:parsed.data.completionDate});
  if(error)return{ok:false,error:error.code==="PGRST202"||error.code==="42883"?"Falta aplicar la migración 004 en Supabase.":"No se pudo terminar el trabajo."};
  revalidatePath(`/trabajos/${parsed.data.jobId}`);revalidatePath("/trabajos");revalidatePath("/cuentas");return{ok:true};
}

export async function archiveJobAction(jobId:string):Promise<ActionResult>{
  const user=await requireUser("admin"),id=z.string().uuid().safeParse(jobId);
  if(!id.success)return{ok:false,error:"Trabajo inválido."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("jobs").update({archived_at:new Date().toISOString(),updated_by:user.id}).eq("id",id.data).is("archived_at",null);
  if(error)return{ok:false,error:"No se pudo eliminar el trabajo."};
  revalidatePath("/trabajos");revalidatePath(`/trabajos/${id.data}`);revalidatePath("/clientes");revalidatePath("/reportes");revalidatePath("/cuentas");revalidatePath("/panel");return{ok:true};
}

const clientSchema=z.object({
  name:z.string().trim().min(2).max(160),identification:z.string().trim().max(40),phone:z.string().trim().min(7).max(30),
  email:z.string().trim().email().or(z.literal("")),address:z.string().trim().max(300),notes:z.string().trim().max(1000),
});

export async function createClientAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser("admin"),parsed=clientSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Revisa el nombre, teléfono y correo."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("clients").insert({...parsed.data,identification:parsed.data.identification||null,email:parsed.data.email||null,address:parsed.data.address||null,notes:parsed.data.notes||null,created_by:user.id,updated_by:user.id});
  if(error)return{ok:false,error:"No se pudo crear el cliente."};
  revalidatePath("/clientes");revalidatePath("/trabajos");return{ok:true};
}

export async function updateClientAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser("admin"),id=z.string().uuid().safeParse(form.get("clientId")),parsed=clientSchema.safeParse(Object.fromEntries(form));
  if(!id.success||!parsed.success)return{ok:false,error:"Revisa los datos del cliente."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("clients").update({...parsed.data,identification:parsed.data.identification||null,email:parsed.data.email||null,address:parsed.data.address||null,notes:parsed.data.notes||null,updated_by:user.id}).eq("id",id.data).is("archived_at",null);
  if(error)return{ok:false,error:"No se pudo actualizar el cliente."};
  revalidatePath("/clientes");revalidatePath("/trabajos");return{ok:true};
}

export async function archiveClientAction(clientId:string):Promise<ActionResult>{
  const user=await requireUser("admin"),id=z.string().uuid().safeParse(clientId);
  if(!id.success)return{ok:false,error:"Cliente inválido."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("clients").update({archived_at:new Date().toISOString(),updated_by:user.id}).eq("id",id.data).is("archived_at",null);
  if(error)return{ok:false,error:"No se pudo eliminar el cliente."};
  revalidatePath("/clientes");revalidatePath("/trabajos");return{ok:true};
}

const budgetItemSchema=z.object({jobId:z.string().uuid(),description:z.string().trim().min(2).max(300),quantity:z.string(),unit:z.string().trim().min(1).max(30),unitPrice:z.string()});
const parseQuantity=(value:string)=>{const quantity=Number(value.trim().replace(",","."));if(!Number.isFinite(quantity)||quantity<=0)throw new Error();return quantity};

async function refreshJobBudget(jobId:string,userId:string){
  const supabase=await createServerSupabaseClient();if(!supabase)return;
  const{data}=await supabase.from("job_budget_items").select("quantity,unit_price_cents").eq("job_id",jobId);
  const total=(data??[]).reduce((sum,row)=>sum+Math.round(Number(row.quantity)*Number(row.unit_price_cents)),0);
  await supabase.from("jobs").update({internal_budget_cents:total,updated_by:userId}).eq("id",jobId);
}

export async function createBudgetItemAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser("admin"),parsed=budgetItemSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Completa el material o servicio, cantidad, medida y costo."};
  try{
    const quantity=parseQuantity(parsed.data.quantity),unitPriceCents=decimalToCents(parsed.data.unitPrice);
    const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
    const{error}=await supabase.from("job_budget_items").insert({job_id:parsed.data.jobId,description:parsed.data.description,quantity,unit:parsed.data.unit,unit_price_cents:unitPriceCents,created_by:user.id});
    if(error)throw error;await refreshJobBudget(parsed.data.jobId,user.id);
  }catch{return{ok:false,error:"No se pudo guardar el costo. Revisa los valores."}}
  revalidatePath(`/trabajos/${parsed.data.jobId}`);revalidatePath("/trabajos");return{ok:true};
}

export async function deleteBudgetItemAction(jobId:string,itemId:string):Promise<ActionResult>{
  const user=await requireUser("admin"),job=z.string().uuid().safeParse(jobId),item=z.string().uuid().safeParse(itemId);
  if(!job.success||!item.success)return{ok:false,error:"Costo inválido."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("job_budget_items").delete().eq("id",item.data).eq("job_id",job.data);
  if(error)return{ok:false,error:"No se pudo eliminar el costo."};
  await refreshJobBudget(job.data,user.id);revalidatePath(`/trabajos/${job.data}`);revalidatePath("/trabajos");return{ok:true};
}

const jobExtraSchema=z.object({jobId:z.string().uuid(),description:z.string().trim().min(2).max(300),amount:z.string(),date:z.string().date()});
export async function createJobExtraAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  await requireUser("admin");const parsed=jobExtraSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Escribe qué trabajo extra se hizo, su valor y la fecha."};
  let amountCents:number;try{amountCents=decimalToCents(parsed.data.amount)}catch{return{ok:false,error:"El valor del trabajo extra no es válido."}}if(amountCents<=0)return{ok:false,error:"El valor debe ser mayor que cero."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("add_job_extra",{p_job_id:parsed.data.jobId,p_description:parsed.data.description,p_amount_cents:amountCents,p_extra_date:parsed.data.date});
  if(error)return{ok:false,error:missingBusinessTables(error)||error.code==="PGRST202"||error.code==="42883"?"Falta aplicar la migración de trabajos extras en Supabase.":"No se pudo guardar el trabajo extra."};
  refreshJobPages(parsed.data.jobId);return{ok:true};
}

export async function deleteJobExtraAction(jobId:string,extraId:string):Promise<ActionResult>{
  await requireUser("admin");const parsed=z.object({jobId:z.string().uuid(),extraId:z.string().uuid()}).safeParse({jobId,extraId});
  if(!parsed.success)return{ok:false,error:"Trabajo extra inválido."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("delete_job_extra",{p_job_id:parsed.data.jobId,p_extra_id:parsed.data.extraId,p_change_date:todayEcuador()});
  if(error)return{ok:false,error:"No se pudo eliminar el trabajo extra."};
  refreshJobPages(parsed.data.jobId);return{ok:true};
}

const jobLaborSchema=z.object({jobId:z.string().uuid(),workerName:z.string().trim().min(2).max(160),dailyRate:z.string(),daysWorked:z.string(),paid:z.string().optional()});
export async function createJobLaborAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  await requireUser("admin");const parsed=jobLaborSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Escribe el trabajador, cuánto gana por día y cuántos días trabajó."};
  let dailyRateCents:number,daysWorked:number;try{dailyRateCents=decimalToCents(parsed.data.dailyRate);daysWorked=parseQuantity(parsed.data.daysWorked)}catch{return{ok:false,error:"Revisa el pago diario y los días trabajados."}}if(dailyRateCents<=0||daysWorked>366)return{ok:false,error:"El pago diario y los días deben ser mayores que cero."};
  const amountCents=Math.round(dailyRateCents*daysWorked),paid=parsed.data.paid==="yes",registeredOn=todayEcuador(),description=`${daysWorked} ${daysWorked===1?"día":"días"} · pago diario ${(dailyRateCents/100).toFixed(2)} USD`;
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("add_job_labor",{p_job_id:parsed.data.jobId,p_worker_name:parsed.data.workerName,p_work_description:description,p_amount_cents:amountCents,p_agreed_on:registeredOn,p_paid:paid,p_paid_on:paid?registeredOn:null,p_payment_method:paid?"other":null});
  if(error)return{ok:false,error:missingBusinessTables(error)||error.code==="PGRST202"||error.code==="42883"?"Falta aplicar la migración de mano de obra en Supabase.":"No se pudo guardar al trabajador."};
  refreshJobPages(parsed.data.jobId);return{ok:true};
}

export async function payJobLaborAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  await requireUser("admin");const parsed=z.object({jobId:z.string().uuid(),laborId:z.string().uuid(),paidOn:z.string().date(),paymentMethod:z.enum(["cash","transfer","deposit","check","other"])}).safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Revisa la fecha y la forma de pago."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("pay_job_labor",{p_job_id:parsed.data.jobId,p_labor_id:parsed.data.laborId,p_paid_on:parsed.data.paidOn,p_payment_method:parsed.data.paymentMethod});
  if(error)return{ok:false,error:missingBusinessTables(error)||error.code==="PGRST202"||error.code==="42883"?"Falta aplicar la migración de mano de obra en Supabase.":"No se pudo registrar el pago."};
  refreshJobPages(parsed.data.jobId);return{ok:true};
}

export async function deletePendingJobLaborAction(jobId:string,laborId:string):Promise<ActionResult>{
  await requireUser("admin");const parsed=z.object({jobId:z.string().uuid(),laborId:z.string().uuid()}).safeParse({jobId,laborId});
  if(!parsed.success)return{ok:false,error:"Trabajador inválido."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("delete_pending_job_labor",{p_job_id:parsed.data.jobId,p_labor_id:parsed.data.laborId});
  if(error)return{ok:false,error:"Solo se puede eliminar un pago pendiente."};
  refreshJobPages(parsed.data.jobId);return{ok:true};
}

export async function createOrganizedJobAction(clientId:string,input:unknown):Promise<ActionResult>{
  await requireUser("admin");
  const parsed=z.object({clientId:z.string().uuid(),story:organizedNewJobSchema}).safeParse({clientId,story:input});
  if(!parsed.success||parsed.data.story.questions.length>0||!parsed.data.story.name||!parsed.data.story.agreedValueCents)return{ok:false,error:"Faltan datos por aclarar antes de guardar."};
  const payments=parsed.data.story.payments.reduce((sum,item)=>sum+item.amountCents,0),extras=parsed.data.story.extras.reduce((sum,item)=>sum+item.amountCents,0);
  if(payments>parsed.data.story.agreedValueCents+extras)return{ok:false,error:"Los pagos no pueden superar el precio total del trabajo."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const code=`TRA-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,4).toUpperCase()}`;
  const registeredOn=todayEcuador(),workers=parsed.data.story.workers.map(worker=>{const totalCents=Math.round(worker.dailyRateCents*worker.daysWorked);return{workerName:worker.workerName,description:`${worker.daysWorked} ${worker.daysWorked===1?"día":"días"} · pago diario ${(worker.dailyRateCents/100).toFixed(2)} USD`,amountCents:totalCents,agreedOn:registeredOn,paid:worker.paid,paidOn:worker.paid?registeredOn:null,paymentMethod:worker.paid?"other":null}});
  const{error}=await supabase.rpc("create_organized_job",{p_code:code,p_client_id:parsed.data.clientId,p_name:parsed.data.story.name,p_description:parsed.data.story.description,p_location:parsed.data.story.location,p_agreed_cents:parsed.data.story.agreedValueCents,p_budget_cents:parsed.data.story.estimatedCostCents,p_advance_percent:parsed.data.story.advancePercent,p_delivery_date:parsed.data.story.estimatedDeliveryDate,p_payments:parsed.data.story.payments,p_extras:parsed.data.story.extras,p_workers:workers,p_registered_on:registeredOn});
  if(error)return{ok:false,error:missingBusinessTables(error)||error.code==="PGRST202"||error.code==="42883"?"Falta aplicar la migración del registro con IA en Supabase.":"No se pudo guardar la información ordenada."};
  revalidatePath("/panel");revalidatePath("/trabajos");revalidatePath("/clientes");revalidatePath("/reportes");return{ok:true};
}

function refreshJobPages(jobId:string){
  revalidatePath("/panel");revalidatePath("/trabajos");revalidatePath(`/trabajos/${jobId}`);revalidatePath("/clientes");revalidatePath("/reportes");revalidatePath("/cuentas");
}

const movementSchema=z.object({type:z.enum(["income","expense"]),incomeKind:z.enum(["advance","installment"]).optional(),jobId:z.string().uuid(),description:z.string().trim().min(2).max(500),amount:z.string(),date:z.string().date(),paymentMethod:z.enum(["cash","transfer","deposit","check","other"]),category:z.enum(["Materiales","Mano de obra","Otros"]).optional()});
export async function createMovementAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser(),parsed=movementSchema.safeParse(Object.fromEntries(form));if(!parsed.success)return{ok:false,error:"Revisa trabajo, fecha, descripción y valor."};
  let amount:number;try{amount=decimalToCents(parsed.data.amount)}catch{return{ok:false,error:"El valor monetario no es válido."}}if(amount<=0)return{ok:false,error:"El valor debe ser mayor que cero."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const confirmed=user.role==="admin",common={job_id:parsed.data.jobId,transaction_date:parsed.data.date,description:parsed.data.description,amount_cents:amount,payment_method:parsed.data.paymentMethod,registered_by:user.id,status:confirmed?"confirmed":"pending",origin:"manual",idempotency_key:crypto.randomUUID(),confirmed_by:confirmed?user.id:null,confirmed_at:confirmed?new Date().toISOString():null};
  if(parsed.data.type==="income"){
    const{error}=await supabase.from("income_transactions").insert({...common,income_type:parsed.data.incomeKind??"installment"});if(error)return{ok:false,error:"No se pudo registrar el ingreso."};
    if(confirmed&&parsed.data.incomeKind==="advance")await supabase.from("jobs").update({status:"in_progress",start_date:parsed.data.date,updated_by:user.id}).eq("id",parsed.data.jobId).is("start_date",null);
    if(confirmed)await supabase.rpc("sync_job_receivable",{p_job_id:parsed.data.jobId,p_date:parsed.data.date});
  }else{
    const{data:category}=await supabase.from("expense_categories").select("id").eq("name",parsed.data.category||"Otros").single();if(!category)return{ok:false,error:"La categoría no existe."};
    const{error}=await supabase.from("expense_transactions").insert({...common,category_id:category.id,spent_by:user.id});if(error)return{ok:false,error:"No se pudo registrar el gasto."};
  }
  revalidatePath("/panel");revalidatePath("/trabajos");revalidatePath(`/trabajos/${parsed.data.jobId}`);return{ok:true};
}

export async function reorderJobMovementsAction(jobId:string,movements:unknown):Promise<ActionResult>{
  await requireUser("admin");const parsed=z.object({jobId:z.string().uuid(),movements:z.array(z.object({id:z.string().uuid(),type:z.enum(["income","expense"])})).max(300)}).safeParse({jobId,movements});
  if(!parsed.success)return{ok:false,error:"No se pudo reconocer el nuevo orden."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("reorder_job_movements",{p_job_id:parsed.data.jobId,p_movements:parsed.data.movements});
  if(error)return{ok:false,error:missingBusinessTables(error)||error.code==="PGRST202"||error.code==="42883"?"Falta aplicar la migración para ordenar movimientos.":"No se pudo guardar el nuevo orden."};
  revalidatePath("/trabajos");revalidatePath(`/trabajos/${parsed.data.jobId}`);return{ok:true};
}

const householdSchema=z.object({type:z.enum(["income","expense"]),category:z.string().trim().min(2).max(80),description:z.string().trim().min(2).max(300),amount:z.string(),date:z.string().date(),paymentMethod:z.enum(["cash","transfer","deposit","card","other"])});
export async function createHouseholdTransactionAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser(),parsed=householdSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Revisa el tipo, categoría, fecha, descripción y valor."};
  let amountCents:number;try{amountCents=decimalToCents(parsed.data.amount)}catch{return{ok:false,error:"El valor no es válido."}}if(amountCents<=0)return{ok:false,error:"El valor debe ser mayor que cero."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("household_transactions").insert({transaction_type:parsed.data.type,category:parsed.data.category,description:parsed.data.description,amount_cents:amountCents,transaction_date:parsed.data.date,payment_method:parsed.data.paymentMethod,registered_by:user.id});
  if(error)return{ok:false,error:error.code==="PGRST205"||error.code==="42P01"?"Falta aplicar la migración 005 en Supabase.":"No se pudo guardar el movimiento de la casa."};
  revalidatePath("/casa");return{ok:true};
}

export async function deleteHouseholdTransactionAction(transactionId:string):Promise<ActionResult>{
  await requireUser("admin");const id=z.string().uuid().safeParse(transactionId);if(!id.success)return{ok:false,error:"Movimiento inválido."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("household_transactions").delete().eq("id",id.data);if(error)return{ok:false,error:"No se pudo eliminar el movimiento."};
  revalidatePath("/casa");return{ok:true};
}

const quoteItemSchema=z.object({description:z.string().trim().min(2).max(300),quantity:z.string(),unit:z.string().trim().max(30),unitPrice:z.string()});
const quoteSchema=z.object({clientName:z.string().trim().min(2).max(180),jobId:z.string(),issueDate:z.string().date(),companyName:z.string().trim().min(2).max(180),qualification:z.string().trim().max(180),companyAddress:z.string().trim().min(2).max(300),materials:z.string().trim().max(2000),paymentTerms:z.string().trim().max(2000),closingText:z.string().trim().max(180),signerName:z.string().trim().min(2).max(180),taxPercent:z.string(),items:z.string()});

export async function createQuoteAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser("admin"),parsed=quoteSchema.safeParse(Object.fromEntries(form));
  if(!parsed.success)return{ok:false,error:"Revisa cliente, fecha y detalle de la proforma."};
  let items:z.infer<typeof quoteItemSchema>[],normalized:Array<{description:string;quantity:number;unit:string;unitPriceCents:number;totalCents:number}>;
  try{
    items=z.array(quoteItemSchema).min(1).max(40).parse(JSON.parse(parsed.data.items));
    normalized=items.map(item=>{const quantity=parseQuantity(item.quantity),unitPriceCents=decimalToCents(item.unitPrice);return{description:item.description,quantity,unit:item.unit,unitPriceCents,totalCents:Math.round(quantity*unitPriceCents)}});
  }catch{return{ok:false,error:"Agrega al menos un producto o servicio con cantidad y precio válidos."}}
  const taxPercent=Number(parsed.data.taxPercent.replace(",","."));if(!Number.isFinite(taxPercent)||taxPercent<0||taxPercent>100)return{ok:false,error:"El porcentaje de IVA debe estar entre 0 y 100."};
  const subtotal=normalized.reduce((sum,item)=>sum+item.totalCents,0),tax=Math.round(subtotal*taxPercent/100),supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{data:knownClient}=await supabase.from("clients").select("id").ilike("name",parsed.data.clientName).is("archived_at",null).limit(1).maybeSingle();
  const year=parsed.data.issueDate.slice(0,4),{data:last}=await supabase.from("quotes").select("quote_number").like("quote_number",`PRO-${year}-%`).order("quote_number",{ascending:false}).limit(1).maybeSingle();
  const sequence=String(Number(last?.quote_number?.split("-").at(-1)??0)+1).padStart(3,"0"),number=`PRO-${year}-${sequence}`;
  const{data:quote,error}=await supabase.from("quotes").insert({quote_number:number,client_id:knownClient?.id??null,client_name:parsed.data.clientName,job_id:parsed.data.jobId||null,title:normalized[0].description,issue_date:parsed.data.issueDate,company_name:parsed.data.companyName,qualification:parsed.data.qualification,company_address:parsed.data.companyAddress,materials:parsed.data.materials,payment_terms:parsed.data.paymentTerms,closing_text:parsed.data.closingText,signer_name:parsed.data.signerName,tax_percent:taxPercent,notes:parsed.data.materials||null,terms:parsed.data.paymentTerms||null,subtotal_cents:subtotal,tax_cents:tax,total_cents:subtotal+tax,created_by:user.id,updated_by:user.id}).select("id").single();
  if(error||!quote)return{ok:false,error:missingBusinessTables(error)?"Falta aplicar las migraciones 002 y 003 en Supabase.":"No se pudo crear la proforma."};
  const{error:itemError}=await supabase.from("quote_items").insert(normalized.map((item,index)=>({quote_id:quote.id,position:index+1,description:item.description,quantity:item.quantity,unit:item.unit,unit_price_cents:item.unitPriceCents,total_cents:item.totalCents})));
  if(itemError){await supabase.from("quotes").delete().eq("id",quote.id);return{ok:false,error:"No se pudieron guardar los detalles de la proforma."}}
  revalidatePath("/proformas");return{ok:true};
}

export async function updateQuoteStatusAction(id:string,status:"draft"|"sent"|"approved"|"rejected"):Promise<ActionResult>{
  const user=await requireUser("admin"),quoteId=z.string().uuid().safeParse(id);if(!quoteId.success)return{ok:false,error:"Proforma inválida."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("quotes").update({status,updated_by:user.id}).eq("id",quoteId.data);if(error)return{ok:false,error:"No se pudo cambiar el estado."};
  revalidatePath("/proformas");return{ok:true};
}

export async function deleteQuoteAction(id:string):Promise<ActionResult>{
  await requireUser("admin");const quoteId=z.string().uuid().safeParse(id);if(!quoteId.success)return{ok:false,error:"Proforma inválida."};
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};const{error}=await supabase.from("quotes").delete().eq("id",quoteId.data);
  if(error)return{ok:false,error:"No se pudo eliminar la proforma."};revalidatePath("/proformas");return{ok:true};
}

const accountSchema=z.object({jobId:z.string().uuid(),description:z.string().trim().min(2).max(500),reference:z.string().trim().max(100),issueDate:z.string().date(),amount:z.string()});
const payableSchema=accountSchema.extend({dueDate:z.string().date()}).refine(data=>data.dueDate>=data.issueDate,{message:"El vencimiento no puede ser anterior a la emisión."});
export async function createPayableAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser("admin"),supplier=z.string().trim().min(2).max(180).safeParse(form.get("supplierName")),parsed=payableSchema.safeParse(Object.fromEntries(form));
  if(!supplier.success||!parsed.success)return{ok:false,error:"Revisa proveedor, trabajo, fechas y valor."};
  let amount:number;try{amount=decimalToCents(parsed.data.amount)}catch{return{ok:false,error:"El valor no es válido."}}
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("payable_accounts").insert({job_id:parsed.data.jobId,supplier_name:supplier.data,description:parsed.data.description,reference:parsed.data.reference||null,issue_date:parsed.data.issueDate,due_date:parsed.data.dueDate,amount_cents:amount,created_by:user.id,updated_by:user.id});
  if(error)return{ok:false,error:missingBusinessTables(error)?"Falta aplicar la migración 002 en Supabase antes de guardar cuentas.":"No se pudo guardar la cuenta por pagar."};revalidatePath("/cuentas");return{ok:true};
}

export async function createReceivableAction(_previous:ActionResult,form:FormData):Promise<ActionResult>{
  const user=await requireUser("admin"),parsed=accountSchema.safeParse(Object.fromEntries(form));if(!parsed.success)return{ok:false,error:"Revisa el trabajo, la descripción y el valor."};
  let amount:number;try{amount=decimalToCents(parsed.data.amount)}catch{return{ok:false,error:"El valor no es válido."}}
  const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.from("receivable_schedules").insert({job_id:parsed.data.jobId,description:parsed.data.description,reference:parsed.data.reference||null,issue_date:parsed.data.issueDate,due_date:parsed.data.issueDate,amount_cents:amount,created_by:user.id,updated_by:user.id});
  if(error)return{ok:false,error:missingBusinessTables(error)?"Falta aplicar la migración 002 en Supabase antes de guardar cobros.":"No se pudo guardar el cobro pendiente."};revalidatePath("/cuentas");return{ok:true};
}

export async function markAccountPaidAction(kind:"payable"|"receivable",id:string,date:string,paymentMethod:string):Promise<ActionResult>{
  await requireUser("admin");const parsed=z.object({kind:z.enum(["payable","receivable"]),id:z.string().uuid(),date:z.string().date(),paymentMethod:z.enum(["cash","transfer","deposit","check","other"])}).safeParse({kind,id,date,paymentMethod});
  if(!parsed.success)return{ok:false,error:"Revisa la fecha y forma de pago."};const supabase=await createServerSupabaseClient();if(!supabase)return{ok:true};
  const{error}=await supabase.rpc("settle_business_account",{p_kind:parsed.data.kind,p_account_id:parsed.data.id,p_date:parsed.data.date,p_payment_method:parsed.data.paymentMethod});if(error)return{ok:false,error:missingBusinessTables(error)?"Falta aplicar la migración de cuentas en Supabase.":"No se pudo registrar el pago y saldar la cuenta."};
  revalidatePath("/cuentas");revalidatePath("/panel");return{ok:true};
}
