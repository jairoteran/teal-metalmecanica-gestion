"use client";
import { useActionState, useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";
import { createMovementAction } from "@/app/actions";
import { ReceiptReader } from "@/components/receipt-reader";
import type { ReceiptReading } from "@/domain/receipt";
import { todayEcuador } from "@/lib/utils";

export function MovementForm({jobs,defaultJobId="",embedded=false,onSaved}:{jobs:Array<{id:string;name:string;clientName:string;code:string}>;defaultJobId?:string;embedded?:boolean;onSaved?:()=>void}){
  const[state,action,pending]=useActionState(createMovementAction,{ok:false}),[type,setType]=useState("expense"),[jobId,setJobId]=useState(defaultJobId),[amount,setAmount]=useState(""),[date,setDate]=useState(todayEcuador()),[description,setDescription]=useState(""),router=useRouter();
  useEffect(()=>{if(state.ok){router.refresh();onSaved?.()}},[state.ok,onSaved,router]);
  const selected=jobs.find(job=>job.id===jobId);
  return <form action={action} className={`${embedded?"":"card mx-auto max-w-2xl p-5"} grid w-full gap-4 sm:grid-cols-2`}>
    <ReceiptReader onRead={(reading:ReceiptReading)=>{if(reading.amountCents)setAmount((reading.amountCents/100).toFixed(2).replace(".",","));if(reading.date)setDate(reading.date);if(reading.description)setDescription(reading.description)}}/>
    <label><span className="label mb-1 block">Tipo de movimiento</span><select name="type" className="field" value={type} onChange={event=>setType(event.target.value)}><option value="expense">Gasto</option><option value="income">Ingreso o pago</option></select></label>
    {defaultJobId?<input type="hidden" name="jobId" value={defaultJobId}/>:<label><span className="label mb-1 block">Trabajo obligatorio</span><select name="jobId" className="field" required value={jobId} onChange={event=>setJobId(event.target.value)}><option value="">Selecciona el trabajo</option>{jobs.map(job=><option value={job.id} key={job.id}>{job.name} · {job.clientName}</option>)}</select></label>}
    {selected&&<div className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 sm:col-span-2"><BriefcaseBusiness className="text-[var(--brand)]"/><span><b className="block text-sm">{selected.name}</b><small className="text-[var(--muted)]">Cliente: {selected.clientName} · {selected.code}</small></span></div>}
    {type==="income"?<label><span className="label mb-1 block">¿Qué dinero recibiste?</span><select name="incomeKind" className="field"><option value="advance">Primer anticipo</option><option value="installment">Otro anticipo, abono o saldo</option></select></label>:<label><span className="label mb-1 block">Categoría del gasto</span><select name="category" className="field"><option>Materiales</option><option>Mano de obra</option><option>Otros</option></select></label>}
    <label><span className="label mb-1 block">Valor (USD)</span><input name="amount" className="field" inputMode="decimal" required placeholder="0,00" value={amount} onChange={event=>setAmount(event.target.value)}/></label>
    <label><span className="label mb-1 flex items-center gap-1"><CalendarDays size={14}/>Fecha del movimiento</span><input name="date" className="field" type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label>
    <label><span className="label mb-1 block">Forma de pago</span><select name="paymentMethod" className="field"><option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="deposit">Depósito</option><option value="check">Cheque</option><option value="other">Otro</option></select></label>
    <label className="sm:col-span-2"><span className="label mb-1 block">Descripción</span><textarea name="description" className="field min-h-24" required value={description} onChange={event=>setDescription(event.target.value)}/></label>
    <p className="rounded-xl bg-[var(--brand-soft)] p-3 text-xs text-[var(--brand-dark)] sm:col-span-2">El anticipo, pago o gasto y todos sus comprobantes quedarán asociados únicamente al trabajo seleccionado. Si el trabajo ya fue entregado y tiene saldo pendiente, registra el cobro desde Cuentas.</p>
    {state.error&&<p role="alert" className="rounded-lg bg-[var(--surface-muted)] p-3 text-sm text-[var(--ink)] sm:col-span-2">{state.error}</p>}{state.ok&&!embedded&&<p className="rounded-lg bg-[var(--brand-soft)] p-3 text-sm text-[var(--brand-dark)] sm:col-span-2">Movimiento registrado correctamente.</p>}
    <button disabled={pending||!jobId} className="btn-primary sm:col-span-2">{pending?"Guardando…":"Registrar movimiento"}</button>
  </form>;
}
