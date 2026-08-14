"use client";

import { useState, useTransition } from "react";
import { Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { createOrganizedJobAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { OrganizedNewJob } from "@/domain/job-story";
import { formatDateOnly, formatMoney } from "@/lib/utils";

type ClientOption={id:string;name:string};
const methods:Record<string,string>={cash:"Efectivo",transfer:"Transferencia",deposit:"Depósito",check:"Cheque",other:"Otro"};

export function AIJobEntryDialog({clients,initialClientId=""}:{clients:ClientOption[];initialClientId?:string}){
  const[open,setOpen]=useState(false),[clientId,setClientId]=useState(initialClientId),[text,setText]=useState(""),[result,setResult]=useState<OrganizedNewJob|null>(null),[error,setError]=useState(""),[analyzing,setAnalyzing]=useState(false),[saving,startSaving]=useTransition(),router=useRouter();
  const client=clients.find(item=>item.id===clientId),payments=result?.payments.reduce((sum,item)=>sum+item.amountCents,0)??0,extras=result?.extras.reduce((sum,item)=>sum+item.amountCents,0)??0,total=(result?.agreedValueCents??0)+extras;
  const canSave=!!(result&&result.name&&result.agreedValueCents&&!result.questions.length&&payments<=total);
  function close(){if(analyzing||saving)return;setOpen(false)}
  async function organize(){
    if(!client||text.trim().length<10){setError("Selecciona el cliente y escribe los datos del trabajo.");return}
    setAnalyzing(true);setError("");setResult(null);
    try{
      const response=await fetch("/api/jobs/organize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,client})}),body=await response.json();
      if(!response.ok)throw new Error(body.error??"No se pudo ordenar el texto.");
      setResult(body as OrganizedNewJob);
    }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo ordenar el texto.")}finally{setAnalyzing(false)}
  }
  function save(){
    if(!client||!result||!canSave)return;
    setError("");startSaving(async()=>{const response=await createOrganizedJobAction(client.id,result);if(!response.ok){setError(response.error??"No se pudo crear el trabajo.");return}router.refresh();setOpen(false);setText("");setResult(null);setClientId(initialClientId)});
  }
  return <><button type="button" className="btn-secondary" onClick={()=>setOpen(true)}><Sparkles size={18}/>Crear trabajo con IA</button>{open&&<OverlayPanel wide title="Crear trabajo con IA" description="Selecciona al cliente y cuenta los datos del trabajo con tus propias palabras." onClose={close}>
    <div className="space-y-4">
      <label><span className="label mb-1 block">¿Para qué cliente es?</span><select className="field" value={clientId} disabled={!!result} onChange={event=>setClientId(event.target.value)}><option value="">Selecciona un cliente</option>{clients.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      {!result&&<div className="mt-3 grid gap-4"><label><span className="label mb-1 block">Describe el trabajo</span><textarea className="field min-h-40" value={text} maxLength={4000} onChange={event=>setText(event.target.value)} placeholder="Escribe qué trabajo harán, el precio, cuánto piensas gastar, fechas y cualquier pago recibido."/></label><p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">Los pagos y trabajos extras son opcionales. La IA preparará el trabajo y tú revisarás todo antes de crearlo.</p><button type="button" className="btn-primary w-full" disabled={analyzing||!clientId||text.trim().length<10} onClick={organize}><Sparkles size={17}/>{analyzing?"Ordenando…":"Preparar trabajo"}</button></div>}
      {result&&client&&<div className="space-y-4">
        <div className="rounded-xl bg-[var(--surface-muted)] p-4"><b className="block">Esto entendió la IA</b><p className="mt-1 text-sm text-[var(--muted)]">{result.summary}</p></div>
        {result.questions.length>0&&<div role="alert" className="rounded-xl border border-[var(--accent)] p-4"><b>Falta aclarar:</b><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{result.questions.map(question=><li key={question}>{question}</li>)}</ul></div>}
        <section className="grid gap-3 rounded-xl border border-[var(--line)] p-4 sm:grid-cols-2"><span><small className="label block">CLIENTE</small><b>{client.name}</b></span><span><small className="label block">TRABAJO</small><b>{result.name??"Falta indicar"}</b></span><span><small className="label block">PRECIO ACORDADO</small><b>{result.agreedValueCents?formatMoney(result.agreedValueCents):"Falta indicar"}</b></span><span><small className="label block">CUÁNTO PIENSAS GASTAR</small><b>{result.estimatedCostCents===null?"No indicado":formatMoney(result.estimatedCostCents)}</b></span>{result.location&&<span><small className="label block">LUGAR</small><b>{result.location}</b></span>}<span><small className="label block">ENTREGA PREVISTA</small><b>{result.estimatedDeliveryDate?formatDateOnly(result.estimatedDeliveryDate):"Sin fecha"}</b></span>{result.description&&<span className="sm:col-span-2"><small className="label block">DETALLES</small><span>{result.description}</span></span>}</section>
        <section><h3 className="font-extrabold">Pagos ya recibidos ({result.payments.length})</h3>{result.payments.length?<div className="mt-2 space-y-2">{result.payments.map((payment,index)=><div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={`${payment.date}-${payment.amountCents}-${index}`}><span><b className="block">{payment.description}</b><small className="text-[var(--muted)]">{formatDateOnly(payment.date)} · {methods[payment.paymentMethod]}</small></span><b>+{formatMoney(payment.amountCents)}</b></div>)}</div>:<p className="mt-2 text-sm text-[var(--muted)]">Todavía no se registrará ningún pago.</p>}</section>
        {result.extras.length>0&&<section><h3 className="font-extrabold">Trabajos extras ({result.extras.length})</h3><div className="mt-2 space-y-2">{result.extras.map((extra,index)=><div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={`${extra.date}-${extra.amountCents}-${index}`}><span><b className="block">{extra.description}</b><small className="text-[var(--muted)]">{formatDateOnly(extra.date)}</small></span><b>+{formatMoney(extra.amountCents)}</b></div>)}</div></section>}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--line)] p-4 text-sm"><span><small className="block text-[var(--muted)]">Precio total</small><b>{formatMoney(total)}</b></span><span><small className="block text-[var(--muted)]">Ya pagaron</small><b>{formatMoney(payments)}</b></span><span><small className="block text-[var(--muted)]">Falta cobrar</small><b>{formatMoney(Math.max(total-payments,0))}</b></span></div>
        {payments>total&&<p role="alert" className="rounded-xl border border-[var(--accent)] p-3 text-sm font-bold">Los pagos superan el precio total. Corrige el texto antes de guardar.</p>}
        {error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-secondary" disabled={saving} onClick={()=>{setResult(null);setError("")}}>Corregir texto</button><button type="button" className="btn-primary" disabled={!canSave||saving} onClick={save}><Check size={17}/>{saving?"Creando…":"Confirmar y crear trabajo"}</button></div>
      </div>}
      {error&&!result&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
    </div>
  </OverlayPanel>}</>;
}
