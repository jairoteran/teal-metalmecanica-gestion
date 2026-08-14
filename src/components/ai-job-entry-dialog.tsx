"use client";

import { useState, useTransition } from "react";
import { Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { registerOrganizedJobStoryAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { OrganizedJobStory } from "@/domain/job-story";
import { formatDateOnly, formatMoney } from "@/lib/utils";

type JobOption={id:string;name:string;clientName:string;baseAgreedCents:number;agreedCents:number;receivedCents:number};
const methods:Record<string,string>={cash:"Efectivo",transfer:"Transferencia",deposit:"Depósito",check:"Cheque",other:"Otro"};

export function AIJobEntryDialog({jobs}:{jobs:JobOption[]}){
  const[open,setOpen]=useState(false),[jobId,setJobId]=useState(""),[text,setText]=useState(""),[result,setResult]=useState<OrganizedJobStory|null>(null),[error,setError]=useState(""),[analyzing,setAnalyzing]=useState(false),[saving,startSaving]=useTransition(),router=useRouter();
  const job=jobs.find(item=>item.id===jobId),newPayments=result?.payments.reduce((sum,item)=>sum+item.amountCents,0)??0,newExtras=result?.extras.reduce((sum,item)=>sum+item.amountCents,0)??0;
  const priceMismatch=!!(job&&result?.statedAgreedCents!==null&&result?.statedAgreedCents!==undefined&&result.statedAgreedCents!==job.baseAgreedCents),canSave=!!(result&&!result.questions.length&&!priceMismatch&&(result.payments.length||result.extras.length));
  function close(){if(analyzing||saving)return;setOpen(false)}
  async function organize(){
    if(!job||text.trim().length<10){setError("Selecciona el trabajo y escribe todos los datos.");return}
    setAnalyzing(true);setError("");setResult(null);
    try{
      const response=await fetch("/api/jobs/organize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,job:{id:job.id,name:job.name,clientName:job.clientName,baseAgreedCents:job.baseAgreedCents}})}),body=await response.json();
      if(!response.ok)throw new Error(body.error??"No se pudo ordenar el texto.");
      setResult(body as OrganizedJobStory);
    }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo ordenar el texto.")}finally{setAnalyzing(false)}
  }
  function save(){
    if(!job||!result||!canSave)return;
    setError("");startSaving(async()=>{const response=await registerOrganizedJobStoryAction(job.id,result);if(!response.ok){setError(response.error??"No se pudo guardar.");return}router.refresh();setOpen(false);setText("");setResult(null);setJobId("")});
  }
  return <><button type="button" className="btn-secondary" onClick={()=>setOpen(true)}><Sparkles size={18}/>Registrar texto con IA</button>{open&&<OverlayPanel wide title="Ordenar y registrar con IA" description="Escribe lo sucedido con tus propias palabras. Nada se guarda hasta que confirmes." onClose={close}>
    <div className="space-y-4">
      <label><span className="label mb-1 block">¿De qué trabajo estás hablando?</span><select className="field" value={jobId} disabled={!!result} onChange={event=>setJobId(event.target.value)}><option value="">Selecciona el trabajo</option>{jobs.map(item=><option value={item.id} key={item.id}>{item.name} · {item.clientName}</option>)}</select></label>
      {!result&&<><label><span className="label mb-1 block">Cuéntanos qué pasó</span><textarea className="field min-h-40" value={text} maxLength={4000} onChange={event=>setText(event.target.value)} placeholder="Escribe el precio acordado, cada pago recibido, los trabajos extras, sus valores, fechas y formas de pago."/></label><p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">Incluye cada valor y su fecha. La IA solamente ordenará la información; tú revisarás todo antes de guardarlo.</p><button type="button" className="btn-primary w-full" disabled={analyzing||!jobId||text.trim().length<10} onClick={organize}><Sparkles size={17}/>{analyzing?"Ordenando…":"Ordenar la información"}</button></>}
      {result&&job&&<div className="space-y-4">
        <div className="rounded-xl bg-[var(--surface-muted)] p-4"><b className="block">Esto entendió la IA</b><p className="mt-1 text-sm text-[var(--muted)]">{result.summary}</p></div>
        {priceMismatch&&<p role="alert" className="rounded-xl border border-[var(--accent)] p-3 text-sm font-bold">En el texto aparece {formatMoney(result.statedAgreedCents!)} como precio inicial, pero este trabajo tiene {formatMoney(job.baseAgreedCents)}. Corrige primero el texto o el precio del trabajo.</p>}
        {result.questions.length>0&&<div role="alert" className="rounded-xl border border-[var(--accent)] p-4"><b>Falta aclarar:</b><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{result.questions.map(question=><li key={question}>{question}</li>)}</ul></div>}
        <section><h3 className="font-extrabold">Pagos que se agregarán ({result.payments.length})</h3>{result.payments.length?<div className="mt-2 space-y-2">{result.payments.map((payment,index)=><div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={`${payment.date}-${payment.amountCents}-${index}`}><span><b className="block">{payment.description}</b><small className="text-[var(--muted)]">{formatDateOnly(payment.date)} · {methods[payment.paymentMethod]}</small></span><b>+{formatMoney(payment.amountCents)}</b></div>)}</div>:<p className="mt-2 text-sm text-[var(--muted)]">No se encontró ningún pago.</p>}</section>
        <section><h3 className="font-extrabold">Trabajos extras que se agregarán ({result.extras.length})</h3>{result.extras.length?<div className="mt-2 space-y-2">{result.extras.map((extra,index)=><div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={`${extra.date}-${extra.amountCents}-${index}`}><span><b className="block">{extra.description}</b><small className="text-[var(--muted)]">{formatDateOnly(extra.date)}</small></span><b>+{formatMoney(extra.amountCents)}</b></div>)}</div>:<p className="mt-2 text-sm text-[var(--muted)]">No se encontró ningún trabajo extra.</p>}</section>
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--line)] p-4 text-sm sm:grid-cols-3"><span><small className="block text-[var(--muted)]">Precio después de extras</small><b>{formatMoney(job.agreedCents+newExtras)}</b></span><span><small className="block text-[var(--muted)]">Pagado después de registrar</small><b>{formatMoney(job.receivedCents+newPayments)}</b></span><span className="col-span-2 sm:col-span-1"><small className="block text-[var(--muted)]">Quedará por cobrar</small><b>{formatMoney(Math.max(job.agreedCents+newExtras-job.receivedCents-newPayments,0))}</b></span></div>
        <p className="text-xs text-[var(--muted)]">Estos valores se sumarán a lo que ya estaba registrado. Revisa que no estés repitiendo pagos anteriores.</p>
        {error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-secondary" disabled={saving} onClick={()=>{setResult(null);setError("")}}>Corregir texto</button><button type="button" className="btn-primary" disabled={!canSave||saving} onClick={save}><Check size={17}/>{saving?"Guardando…":"Confirmar y guardar"}</button></div>
      </div>}
      {error&&!result&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
    </div>
  </OverlayPanel>}</>;
}
