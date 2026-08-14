"use client";

import { useState, useTransition } from "react";
import { Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { createOrganizedJobAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { OrganizedNewJob } from "@/domain/job-story";
import { formatDateOnly, formatMoney } from "@/lib/utils";

type ClientOption={id:string;name:string};
type ReviewFields={name:string;agreed:string;cost:string;location:string;deliveryDate:string;description:string};
const methods:Record<string,string>={cash:"Efectivo",transfer:"Transferencia",deposit:"Depósito",check:"Cheque",other:"Otro"};
const moneyInput=(value:number|null)=>value===null?"":(value/100).toFixed(2).replace(".",",");
const parseMoney=(value:string)=>{const amount=Number(value.trim().replace(",","."));return Number.isFinite(amount)&&amount>0?Math.round(amount*100):null};
const reviewFields=(job:OrganizedNewJob):ReviewFields=>({name:job.name??"",agreed:moneyInput(job.agreedValueCents),cost:moneyInput(job.estimatedCostCents),location:job.location??"",deliveryDate:job.estimatedDeliveryDate??"",description:job.description??""});
function questionsLeft(result:OrganizedNewJob,fields:ReviewFields,agreedCents:number|null){return result.questions.filter(question=>{const value=question.toLocaleLowerCase("es");if(value.includes("nombre")&&fields.name.trim().length>=2)return false;if((value.includes("precio")||value.includes("valor acordado"))&&agreedCents)return false;if((value.includes("costo")||value.includes("gastar"))&&fields.cost)return false;if((value.includes("entrega")||value.includes("fecha"))&&fields.deliveryDate)return false;if((value.includes("lugar")||value.includes("ubicaci"))&&fields.location.trim())return false;if((value.includes("descripci")||value.includes("detalle"))&&fields.description.trim())return false;return true})}

export function AIJobEntryDialog({clients,initialClientId=""}:{clients:ClientOption[];initialClientId?:string}){
  const[open,setOpen]=useState(false),[clientId,setClientId]=useState(initialClientId),[text,setText]=useState(""),[result,setResult]=useState<OrganizedNewJob|null>(null),[fields,setFields]=useState<ReviewFields|null>(null),[error,setError]=useState(""),[analyzing,setAnalyzing]=useState(false),[saving,startSaving]=useTransition(),router=useRouter();
  const client=clients.find(item=>item.id===clientId),payments=result?.payments.reduce((sum,item)=>sum+item.amountCents,0)??0,extras=result?.extras.reduce((sum,item)=>sum+item.amountCents,0)??0,agreedCents=fields?parseMoney(fields.agreed):null,costCents=fields?.cost?parseMoney(fields.cost):null,total=(agreedCents??0)+extras,unresolved=result&&fields?questionsLeft(result,fields,agreedCents):[];
  const canSave=!!(result&&fields&&fields.name.trim().length>=2&&agreedCents&&!unresolved.length&&payments<=total);
  const update=(key:keyof ReviewFields,value:string)=>setFields(current=>current?{...current,[key]:value}:current);
  function close(){if(analyzing||saving)return;setOpen(false)}
  async function organize(){
    if(!client||text.trim().length<10){setError("Selecciona el cliente y escribe los datos del trabajo.");return}
    setAnalyzing(true);setError("");setResult(null);setFields(null);
    try{
      const response=await fetch("/api/jobs/organize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,client})}),body=await response.json();
      if(!response.ok)throw new Error(body.error??"No se pudo ordenar el texto.");
      const organized=body as OrganizedNewJob;setResult(organized);setFields(reviewFields(organized));
    }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo ordenar el texto.")}finally{setAnalyzing(false)}
  }
  function save(){
    if(!client||!result||!fields||!canSave||!agreedCents)return;
    const completed:OrganizedNewJob={...result,name:fields.name.trim(),agreedValueCents:agreedCents,estimatedCostCents:costCents,location:fields.location.trim()||null,estimatedDeliveryDate:fields.deliveryDate||null,description:fields.description.trim()||null,questions:unresolved};
    setError("");startSaving(async()=>{const response=await createOrganizedJobAction(client.id,completed);if(!response.ok){setError(response.error??"No se pudo crear el trabajo.");return}router.refresh();setOpen(false);setText("");setResult(null);setFields(null);setClientId(initialClientId)});
  }
  return <><button type="button" className="btn-secondary" onClick={()=>setOpen(true)}><Sparkles size={18}/>Crear trabajo con IA</button>{open&&<OverlayPanel wide title="Crear trabajo con IA" description="Selecciona al cliente y cuenta los datos del trabajo con tus propias palabras." onClose={close}>
    <div className="space-y-4">
      <label><span className="label mb-1 block">¿Para qué cliente es?</span><select className="field" value={clientId} disabled={!!result} onChange={event=>setClientId(event.target.value)}><option value="">Selecciona un cliente</option>{clients.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      {!result&&<div className="mt-3 grid gap-4"><label><span className="label mb-1 block">Describe el trabajo</span><textarea className="field min-h-40" value={text} maxLength={4000} onChange={event=>setText(event.target.value)} placeholder="Escribe qué trabajo harán, el precio, cuánto piensas gastar, fechas y cualquier pago recibido."/></label><p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">Los pagos y trabajos extras son opcionales. La IA preparará el trabajo y tú revisarás todo antes de crearlo.</p><button type="button" className="btn-primary w-full" disabled={analyzing||!clientId||text.trim().length<10} onClick={organize}><Sparkles size={17}/>{analyzing?"Ordenando…":"Preparar trabajo"}</button></div>}
      {result&&fields&&client&&<div className="space-y-4">
        <div className="rounded-xl bg-[var(--surface-muted)] p-4"><b className="block">Esto entendió la IA</b><p className="mt-1 text-sm text-[var(--muted)]">{result.summary}</p></div>
        {unresolved.length>0&&<div role="alert" className="rounded-xl border border-[var(--accent)] p-4"><b>Falta completar:</b><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{unresolved.map(question=><li key={question}>{question}</li>)}</ul></div>}
        <section className="grid gap-4 rounded-xl border border-[var(--line)] p-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><small className="label block">CLIENTE</small><b>{client.name}</b></div>
          <label><span className="label mb-1 block">Nombre corto del trabajo</span><input className="field" value={fields.name} onChange={event=>update("name",event.target.value)} placeholder="Escribe un nombre para identificarlo"/>{result.nameSuggestions.length>0&&<span className="mt-2 flex flex-wrap gap-2">{result.nameSuggestions.filter(name=>name!==fields.name).map(name=><button type="button" className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-left text-xs font-bold" key={name} onClick={()=>update("name",name)}>{name}</button>)}</span>}</label>
          <label><span className="label mb-1 block">Precio acordado (USD)</span><input className="field" inputMode="decimal" value={fields.agreed} onChange={event=>update("agreed",event.target.value)} placeholder="0,00"/></label>
          <label><span className="label mb-1 block">Cuánto piensas gastar (opcional)</span><input className="field" inputMode="decimal" value={fields.cost} onChange={event=>update("cost",event.target.value)} placeholder="0,00"/></label>
          <label><span className="label mb-1 block">Lugar (opcional)</span><input className="field" value={fields.location} onChange={event=>update("location",event.target.value)}/></label>
          <label><span className="label mb-1 block">Entrega prevista (opcional)</span><input className="field" type="date" value={fields.deliveryDate} onChange={event=>update("deliveryDate",event.target.value)}/></label>
          <label className="sm:col-span-2"><span className="label mb-1 block">Detalles (opcional)</span><textarea className="field min-h-20" value={fields.description} onChange={event=>update("description",event.target.value)}/></label>
        </section>
        <section><h3 className="font-extrabold">Pagos ya recibidos ({result.payments.length})</h3>{result.payments.length?<div className="mt-2 space-y-2">{result.payments.map((payment,index)=><div className="money-in-box flex items-start justify-between gap-3 rounded-xl border p-3 text-sm" key={`${payment.date}-${payment.amountCents}-${index}`}><span><b className="block">{payment.description}</b><small className="text-[var(--muted)]">{formatDateOnly(payment.date)} · {methods[payment.paymentMethod]}</small></span><b className="money-in">+{formatMoney(payment.amountCents)}</b></div>)}</div>:<p className="mt-2 text-sm text-[var(--muted)]">Todavía no se registrará ningún pago.</p>}</section>
        {result.extras.length>0&&<section><h3 className="font-extrabold">Trabajos extras ({result.extras.length})</h3><div className="mt-2 space-y-2">{result.extras.map((extra,index)=><div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={`${extra.date}-${extra.amountCents}-${index}`}><span><b className="block">{extra.description}</b><small className="text-[var(--muted)]">{formatDateOnly(extra.date)}</small></span><b>+{formatMoney(extra.amountCents)}</b></div>)}</div></section>}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--line)] p-4 text-sm"><span><small className="block text-[var(--muted)]">Precio total</small><b>{formatMoney(total)}</b></span><span><small className="block text-[var(--muted)]">Ya pagaron</small><b className="money-in">{formatMoney(payments)}</b></span><span><small className="block text-[var(--muted)]">Falta cobrar</small><b className="money-pending">{formatMoney(Math.max(total-payments,0))}</b></span></div>
        {payments>total&&<p role="alert" className="rounded-xl border border-[var(--accent)] p-3 text-sm font-bold">Los pagos superan el precio total. Corrige el precio antes de guardar.</p>}
        {error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-secondary" disabled={saving} onClick={()=>{setResult(null);setFields(null);setError("")}}>Volver al texto</button><button type="button" className="btn-primary" disabled={!canSave||saving} onClick={save}><Check size={17}/>{saving?"Creando…":"Confirmar y crear trabajo"}</button></div>
      </div>}
      {error&&!result&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
    </div>
  </OverlayPanel>}</>;
}
