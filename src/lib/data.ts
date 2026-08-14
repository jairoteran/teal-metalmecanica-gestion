import { e2eClients, e2eJobExtras, e2eJobs, e2eMovements } from "@/lib/e2e-fixtures";
import { isE2EFixtureMode } from "@/lib/runtime";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ReceiptSummary } from "@/components/receipt-manager";

export type WorkspaceClient={id:string;name:string;identification:string;phone:string;email:string;address:string;notes:string;jobCount:number;pendingCents:number;createdAt:string};
export type WorkspaceJob={id:string;code:string;name:string;clientId:string;clientName:string;status:string;baseAgreedCents:number;extraCents:number;agreedCents:number;receivedCents:number;spentCents:number;budgetCents:number|null;advancePercent:number|null;createdAt:string;startDate:string|null;due:string|null};
export type MovementRow={id:string;jobId:string;type:"income"|"expense";movementLabel:string;description:string;jobName:string;clientName:string;amountCents:number;date:string;status:"pending"|"confirmed"|"voided";paymentMethod:string;sortOrder:number;createdAt:string;receipts:ReceiptSummary[]};
export type BudgetItem={id:string;description:string;quantity:number;unit:string;unitPriceCents:number;totalCents:number;createdAt:string};
export type JobExtra={id:string;jobId:string;description:string;amountCents:number;date:string;createdAt:string};
export type JobLabor={id:string;jobId:string;workerName:string;description:string;amountCents:number;agreedOn:string;status:"pending"|"paid";paidOn:string|null;paymentMethod:string|null;expenseId:string|null};
type QuoteItem={id:string;description:string;quantity:number;unit:string;unitPriceCents:number;totalCents:number};
export type QuoteRow={id:string;number:string;clientId:string|null;clientName:string;jobId:string|null;jobName:string|null;title:string;issueDate:string;status:"draft"|"sent"|"approved"|"rejected"|"expired";companyName:string;qualification:string;companyAddress:string;materials:string;paymentTerms:string;closingText:string;signerName:string;taxPercent:number;subtotalCents:number;taxCents:number;totalCents:number;items:QuoteItem[]};
export type AccountRow={id:string;kind:"payable"|"receivable";jobId:string;jobName:string;clientName:string;supplierName:string;description:string;reference:string;issueDate:string;dueDate:string;amountCents:number;paidCents:number;status:"pending"|"partial"|"paid"|"cancelled"};
export type HouseholdTransaction={id:string;type:"income"|"expense";category:string;description:string;amountCents:number;date:string;paymentMethod:string;createdAt:string};

const statuses:Record<string,string>={quote:"En curso",pending_approval:"En curso",approved:"En curso",in_progress:"En curso",paused:"En curso",finished:"Terminado",delivered:"Terminado",cancelled:"Terminado"};
const payments:Record<string,string>={cash:"Efectivo",transfer:"Transferencia",deposit:"Depósito",check:"Cheque",other:"Otro"};
const householdPayments:Record<string,string>={...payments,card:"Tarjeta"};
const isE2E=isE2EFixtureMode;

export async function loadHouseholdTransactions():Promise<HouseholdTransaction[]>{
  const supabase=await createServerSupabaseClient();if(!supabase)return[];
  const{data,error}=await supabase.from("household_transactions").select("id,transaction_type,category,description,amount_cents,transaction_date,payment_method,created_at").order("transaction_date",{ascending:false}).order("created_at",{ascending:false});
  if(error)return[];
  return(data??[]).map(row=>({id:row.id,type:row.transaction_type as "income"|"expense",category:row.category,description:row.description,amountCents:Number(row.amount_cents),date:row.transaction_date,paymentMethod:householdPayments[row.payment_method]??"Otro",createdAt:row.created_at}));
}

function e2eWorkspace(){
  const clients:WorkspaceClient[]=e2eClients.map((client,index)=>{const jobs=e2eJobs.filter(job=>job.client===client.name);return{id:`1000000${index+1}-0000-4000-8000-000000000000`,name:client.name,identification:"",phone:client.phone,email:"",address:"",notes:"",jobCount:jobs.length,pendingCents:jobs.reduce((total,job)=>total+job.agreed+e2eJobExtras.filter(extra=>extra.jobId===job.id).reduce((sum,extra)=>sum+extra.amount,0)-job.received,0),createdAt:`2026-0${index+5}-01`}});
  const jobs:WorkspaceJob[]=e2eJobs.map((job,index)=>{const extraCents=e2eJobExtras.filter(extra=>extra.jobId===job.id).reduce((sum,extra)=>sum+extra.amount,0);return{id:job.id,code:job.code,name:job.name,clientId:clients.find(client=>client.name===job.client)?.id??"",clientName:job.client,status:job.status==="Terminado"?"Terminado":"En curso",baseAgreedCents:job.agreed,extraCents,agreedCents:job.agreed+extraCents,receivedCents:job.received,spentCents:job.spent,budgetCents:job.budget,advancePercent:50,createdAt:`2026-07-${String(index+10).padStart(2,"0")}`,startDate:`2026-07-${String(index+12).padStart(2,"0")}`,due:`2026-08-${String(index+12).padStart(2,"0")}`}});
  return{clients,jobs};
}

export async function loadJobsWorkspace(){
  const supabase=await createServerSupabaseClient();if(!supabase)return isE2E?e2eWorkspace():{clients:[],jobs:[]};
  const[{data:clientRows,error:clientError},{data:jobRows,error:jobError},{data:incomes},{data:expenses},{data:extraRows}]=await Promise.all([
    supabase.from("clients").select("id,name,identification,phone,email,address,notes,archived_at,created_at").order("name"),
    supabase.from("jobs").select("id,code,client_id,name,status,agreed_value_cents,internal_budget_cents,advance_percent,created_at,start_date,estimated_delivery_date").is("archived_at",null).order("created_at",{ascending:false}),
    supabase.from("income_transactions").select("job_id,amount_cents,income_type,transaction_date").eq("status","confirmed"),
    supabase.from("expense_transactions").select("job_id,amount_cents").eq("status","confirmed"),
    supabase.from("job_extras").select("job_id,amount_cents"),
  ]);
  if(clientError||jobError)return{clients:[],jobs:[]};
  const received=new Map<string,number>(),spent=new Map<string,number>(),extras=new Map<string,number>(),firstPaymentDate=new Map<string,string>();
  for(const row of incomes??[]){received.set(row.job_id,(received.get(row.job_id)??0)+Number(row.amount_cents));const saved=firstPaymentDate.get(row.job_id);if(!saved||row.transaction_date<saved)firstPaymentDate.set(row.job_id,row.transaction_date)}
  for(const row of expenses??[])spent.set(row.job_id,(spent.get(row.job_id)??0)+Number(row.amount_cents));
  for(const row of extraRows??[])extras.set(row.job_id,(extras.get(row.job_id)??0)+Number(row.amount_cents));
  const allClients=clientRows??[],clientNames=new Map(allClients.map(row=>[row.id,row.name]));
  const jobs:WorkspaceJob[]=(jobRows??[]).map(row=>{const baseAgreedCents=Number(row.agreed_value_cents),extraCents=extras.get(row.id)??0;return{id:row.id,code:row.code,name:row.name,clientId:row.client_id,clientName:clientNames.get(row.client_id)??"Cliente archivado",status:statuses[row.status]??"En curso",baseAgreedCents,extraCents,agreedCents:baseAgreedCents+extraCents,receivedCents:received.get(row.id)??0,spentCents:spent.get(row.id)??0,budgetCents:row.internal_budget_cents===null?null:Number(row.internal_budget_cents),advancePercent:row.advance_percent===null?null:Number(row.advance_percent),createdAt:row.created_at,startDate:row.start_date??firstPaymentDate.get(row.id)??null,due:row.estimated_delivery_date}});
  const clients:WorkspaceClient[]=allClients.filter(row=>row.archived_at===null).map(row=>{const own=jobs.filter(job=>job.clientId===row.id);return{id:row.id,name:row.name,identification:row.identification??"",phone:row.phone,email:row.email??"",address:row.address??"",notes:row.notes??"",jobCount:own.length,pendingCents:own.reduce((total,job)=>total+job.agreedCents-job.receivedCents,0),createdAt:row.created_at}});
  return{clients,jobs};
}

export async function loadJobExtras(jobId:string):Promise<JobExtra[]>{
  const supabase=await createServerSupabaseClient();
  if(!supabase)return isE2E?e2eJobExtras.filter(item=>item.jobId===jobId).map(item=>({id:item.id,jobId:item.jobId,description:item.description,amountCents:item.amount,date:item.date,createdAt:item.date})):[];
  const{data,error}=await supabase.from("job_extras").select("id,job_id,description,amount_cents,extra_date,created_at").eq("job_id",jobId).order("extra_date").order("created_at");
  if(error)return[];
  return(data??[]).map(row=>({id:row.id,jobId:row.job_id,description:row.description,amountCents:Number(row.amount_cents),date:row.extra_date,createdAt:row.created_at}));
}

export async function loadJobBudgetItems(jobId:string):Promise<BudgetItem[]>{
  const supabase=await createServerSupabaseClient();
  if(!supabase)return[];
  const{data,error}=await supabase.from("job_budget_items").select("id,description,quantity,unit,unit_price_cents,created_at").eq("job_id",jobId).order("created_at");
  if(error)return[];
  return(data??[]).map(row=>{const quantity=Number(row.quantity),unitPriceCents=Number(row.unit_price_cents);return{id:row.id,description:row.description,quantity,unit:row.unit,unitPriceCents,totalCents:Math.round(quantity*unitPriceCents),createdAt:row.created_at}});
}

export async function loadJobLabor(jobId:string):Promise<JobLabor[]>{
  const supabase=await createServerSupabaseClient();
  if(!supabase)return[];
  const{data,error}=await supabase.from("job_labor").select("id,job_id,worker_name,work_description,agreed_amount_cents,agreed_on,status,paid_on,payment_method,expense_id").eq("job_id",jobId).order("agreed_on").order("created_at");
  if(error)return[];
  return(data??[]).map(row=>({id:row.id,jobId:row.job_id,workerName:row.worker_name,description:row.work_description??"",amountCents:Number(row.agreed_amount_cents),agreedOn:row.agreed_on,status:row.status as "pending"|"paid",paidOn:row.paid_on,paymentMethod:row.payment_method,expenseId:row.expense_id}));
}

export async function loadMovements():Promise<MovementRow[]>{
  const supabase=await createServerSupabaseClient();
  if(!supabase)return isE2E?e2eMovements.map((movement,index)=>({id:`5000000${index+1}-0000-4000-8000-000000000000`,jobId:e2eJobs[index%e2eJobs.length].id,type:movement.type as "income"|"expense",movementLabel:movement.type==="income"?"Anticipo":"Materiales",description:movement.description,jobName:e2eJobs[index%e2eJobs.length].name,clientName:e2eJobs[index%e2eJobs.length].client,amountCents:movement.amount,date:index<2?"2026-08-02":"2026-08-01",status:movement.confirmed?"confirmed":"pending",paymentMethod:"Efectivo",sortOrder:e2eMovements.length-index,createdAt:`2026-08-0${index+1}T12:00:00Z`,receipts:index===0?[{id:"90000001-0000-4000-8000-000000000000",fileName:"comprobante-prueba.jpg",mimeType:"image/jpeg",createdAt:"2026-08-02"}]:[]})):[];
  const[{data:jobs},{data:clients},{data:incomes},{data:expenses},{data:categories},{data:attachments}]=await Promise.all([
    supabase.from("jobs").select("id,name,client_id"),supabase.from("clients").select("id,name"),
    supabase.from("income_transactions").select("id,job_id,income_type,description,amount_cents,transaction_date,status,payment_method,display_order,created_at").order("display_order",{ascending:false}).order("created_at",{ascending:false}),
    supabase.from("expense_transactions").select("id,job_id,category_id,description,amount_cents,transaction_date,status,payment_method,display_order,created_at").order("display_order",{ascending:false}).order("created_at",{ascending:false}),
    supabase.from("expense_categories").select("id,name"),
    supabase.from("attachments").select("id,file_name,mime_type,income_id,expense_id,created_at"),
  ]);
  const clientsById=new Map((clients??[]).map(row=>[row.id,row.name])),jobsById=new Map((jobs??[]).map(row=>[row.id,row])),categoriesById=new Map((categories??[]).map(row=>[row.id,row.name]));
  function files(id:string,type:"income"|"expense"):ReceiptSummary[]{return(attachments??[]).filter(row=>(type==="income"?row.income_id:row.expense_id)===id).map(row=>({id:row.id,fileName:row.file_name,mimeType:row.mime_type,createdAt:row.created_at}))}
  const mapRow=(row:{id:string;job_id:string;description:string;amount_cents:number;transaction_date:string;status:string;payment_method:string;display_order:number;created_at:string;income_type?:string;category_id?:string},type:"income"|"expense"):MovementRow=>{const job=jobsById.get(row.job_id),incomeLabels:Record<string,string>={advance:"Anticipo",installment:"Abono o saldo",final_payment:"Pago final",additional:"Pago adicional",other:"Ingreso"};return{id:row.id,jobId:row.job_id,type,movementLabel:type==="income"?incomeLabels[row.income_type??""]??"Ingreso":categoriesById.get(row.category_id??"")??"Otros",description:row.description,jobName:job?.name??"Trabajo archivado",clientName:clientsById.get(job?.client_id??"")??"Sin cliente",amountCents:Number(row.amount_cents),date:row.transaction_date,status:row.status as MovementRow["status"],paymentMethod:payments[row.payment_method]??row.payment_method,sortOrder:Number(row.display_order),createdAt:row.created_at,receipts:files(row.id,type)}};
  return[...(incomes??[]).map(row=>mapRow(row,"income")),...(expenses??[]).map(row=>mapRow(row,"expense"))].sort((a,b)=>b.sortOrder-a.sortOrder||b.createdAt.localeCompare(a.createdAt));
}

export async function loadBusinessAccounts():Promise<{quotes:QuoteRow[];payables:AccountRow[];receivables:AccountRow[]}>{
  const supabase=await createServerSupabaseClient(),{clients,jobs}=await loadJobsWorkspace();
  if(!supabase){
    if(!isE2E)return{quotes:[],payables:[],receivables:[]};
    const quote:QuoteRow={id:"70000001-0000-4000-8000-000000000000",number:"PRO-2026-001",clientId:clients[0]?.id??null,clientName:"CURTIDURÍA TUNGURAHUA",jobId:jobs[0]?.id??null,jobName:jobs[0]?.name??null,title:"PASAMANOS METÁLICOS",issueDate:"2026-08-02",status:"draft",companyName:"TE&AL METALMECANICA",qualification:"CALIFICACIÓN ARTESANAL",companyAddress:"AMBATO, PARROQUIA CUNCHIBAMBA",materials:"TUBO REDONDO DE 45 mm GALVANIZADO\nPINTURA ESMALTE",paymentTerms:"50% AL CONFIRMAR EL TRABAJO\n50% CONTRAENTREGA",closingText:"ATENTAMENTE,",signerName:"TEC. JAIRO TERAN",taxPercent:0,subtotalCents:54900,taxCents:0,totalCents:54900,items:[{id:"71000001-0000-4000-8000-000000000000",description:"PASAMANOS METÁLICOS",quantity:14.46,unit:"m/l",unitPriceCents:3800,totalCents:54900}]};
    const payable:AccountRow={id:"72000001-0000-4000-8000-000000000000",kind:"payable",jobId:jobs[0]?.id??"",jobName:jobs[0]?.name??"Cubierta de patio",clientName:jobs[0]?.clientName??"Carlos Mena",supplierName:"Ferretería Central",description:"Tubos y planchas galvanizadas",reference:"FAC-1042",issueDate:"2026-08-01",dueDate:"2026-08-10",amountCents:85000,paidCents:25000,status:"partial"};
    const receivable:AccountRow={id:"73000001-0000-4000-8000-000000000000",kind:"receivable",jobId:jobs[0]?.id??"",jobName:jobs[0]?.name??"Cubierta de patio",clientName:jobs[0]?.clientName??"Carlos Mena",supplierName:"",description:"Saldo final del trabajo",reference:"PRO-2026-001",issueDate:"2026-08-02",dueDate:"2026-08-12",amountCents:120000,paidCents:0,status:"pending"};
    return{quotes:[quote],payables:[payable],receivables:[receivable]};
  }
  const[{data:quoteRows,error:quoteError},{data:itemRows},{data:payableRows,error:payableError},{data:receivableRows,error:receivableError}]=await Promise.all([
    supabase.from("quotes").select("id,quote_number,client_id,client_name,job_id,title,issue_date,status,company_name,qualification,company_address,materials,payment_terms,closing_text,signer_name,tax_percent,subtotal_cents,tax_cents,total_cents").order("issue_date",{ascending:false}),
    supabase.from("quote_items").select("id,quote_id,description,quantity,unit,unit_price_cents,total_cents").order("position"),
    supabase.from("payable_accounts").select("id,job_id,supplier_name,description,reference,issue_date,due_date,amount_cents,paid_cents,status").order("due_date"),
    supabase.from("receivable_schedules").select("id,job_id,description,reference,issue_date,due_date,amount_cents,paid_cents,status").order("due_date"),
  ]);
  if(quoteError||payableError||receivableError)return{quotes:[],payables:[],receivables:[]};
  const jobsById=new Map(jobs.map(job=>[job.id,job])),clientsById=new Map(clients.map(client=>[client.id,client]));
  const quotes:QuoteRow[]=(quoteRows??[]).map(row=>({id:row.id,number:row.quote_number,clientId:row.client_id,clientName:row.client_name??(row.client_id?clientsById.get(row.client_id):null)??"Cliente",jobId:row.job_id,jobName:row.job_id?jobsById.get(row.job_id)?.name??"Trabajo archivado":null,title:row.title,issueDate:row.issue_date,status:row.status as QuoteRow["status"],companyName:row.company_name,qualification:row.qualification,companyAddress:row.company_address,materials:row.materials,paymentTerms:row.payment_terms,closingText:row.closing_text,signerName:row.signer_name,taxPercent:Number(row.tax_percent),subtotalCents:Number(row.subtotal_cents),taxCents:Number(row.tax_cents),totalCents:Number(row.total_cents),items:(itemRows??[]).filter(item=>item.quote_id===row.id).map(item=>({id:item.id,description:item.description,quantity:Number(item.quantity),unit:item.unit,unitPriceCents:Number(item.unit_price_cents),totalCents:Number(item.total_cents)}))}));
  const account=(row:{id:string;job_id:string;description:string;reference:string|null;issue_date:string;due_date:string;amount_cents:number;paid_cents:number;status:string;supplier_name?:string},kind:"payable"|"receivable"):AccountRow=>{const job=jobsById.get(row.job_id);return{id:row.id,kind,jobId:row.job_id,jobName:job?.name??"Trabajo archivado",clientName:job?.clientName??"Cliente archivado",supplierName:row.supplier_name??"",description:row.description,reference:row.reference??"",issueDate:row.issue_date,dueDate:row.due_date,amountCents:Number(row.amount_cents),paidCents:Number(row.paid_cents),status:row.status as AccountRow["status"]}};
  return{quotes,payables:(payableRows??[]).map(row=>account(row,"payable")),receivables:(receivableRows??[]).map(row=>account(row,"receivable"))};
}
