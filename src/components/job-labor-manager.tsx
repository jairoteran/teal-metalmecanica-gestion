"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { CheckCircle2, Plus, Trash2, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { createJobLaborAction, deletePendingJobLaborAction, payJobLaborAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { JobLabor } from "@/lib/data";
import { formatDateOnly, formatMoney, todayEcuador } from "@/lib/utils";

const methods:Record<string,string>={cash:"Efectivo",transfer:"Transferencia",deposit:"Depósito",check:"Cheque",other:"Otro"};

function LaborForm({jobId,onDone,onClose}:{jobId:string;onDone:()=>void;onClose:()=>void}){
  const[state,action,pending]=useActionState(createJobLaborAction,{ok:false}),[alreadyPaid,setAlreadyPaid]=useState(false);
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  return <OverlayPanel title="Agregar trabajador" description="Anota cuánto cobra esta persona por este trabajo." onClose={onClose}>
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="jobId" value={jobId}/>
      <label><span className="label mb-1 block">Nombre del trabajador</span><input className="field" name="workerName" required minLength={2}/></label>
      <label><span className="label mb-1 block">¿Cuánto cobra? (USD)</span><input className="field" name="amount" required inputMode="decimal" placeholder="0,00"/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">¿Qué trabajo realizará? (opcional)</span><input className="field" name="description" placeholder="Ej. Soldadura, pintura o instalación"/></label>
      <label><span className="label mb-1 block">Fecha del acuerdo</span><input className="field" name="agreedOn" type="date" required defaultValue={todayEcuador()}/></label>
      <label className="flex items-center gap-3 rounded-xl border border-[var(--line)] p-3"><input type="checkbox" name="paid" value="yes" checked={alreadyPaid} onChange={event=>setAlreadyPaid(event.target.checked)}/><span><b className="block">Ya se le pagó</b><small className="text-[var(--muted)]">Marcarlo como gasto real</small></span></label>
      {alreadyPaid&&<><label><span className="label mb-1 block">Fecha del pago</span><input className="field" name="paidOn" type="date" required defaultValue={todayEcuador()}/></label><label><span className="label mb-1 block">Forma de pago</span><select className="field" name="paymentMethod" defaultValue="cash"><option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="deposit">Depósito</option><option value="check">Cheque</option><option value="other">Otro</option></select></label></>}
      {!alreadyPaid&&<input type="hidden" name="paymentMethod" value="cash"/>}
      <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)] sm:col-span-2">Si todavía no le pagas, quedará como pendiente y no aumentará los gastos del trabajo.</p>
      {state.error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={pending}>{pending?"Guardando…":"Guardar trabajador"}</button></div>
    </form>
  </OverlayPanel>;
}

function PayLaborForm({jobId,item,onDone,onClose}:{jobId:string;item:JobLabor;onDone:()=>void;onClose:()=>void}){
  const[state,action,pending]=useActionState(payJobLaborAction,{ok:false});
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  return <OverlayPanel title={`Pagar a ${item.workerName}`} description={`Se registrará ${formatMoney(item.amountCents)} como gasto de mano de obra.`} onClose={onClose}>
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="jobId" value={jobId}/><input type="hidden" name="laborId" value={item.id}/>
      <label><span className="label mb-1 block">Fecha del pago</span><input className="field" name="paidOn" type="date" required defaultValue={todayEcuador()}/></label>
      <label><span className="label mb-1 block">Forma de pago</span><select className="field" name="paymentMethod" defaultValue="cash"><option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="deposit">Depósito</option><option value="check">Cheque</option><option value="other">Otro</option></select></label>
      {state.error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={pending}>{pending?"Guardando…":"Confirmar pago"}</button></div>
    </form>
  </OverlayPanel>;
}

export function JobLaborManager({jobId,items}:{jobId:string;items:JobLabor[]}){
  const[adding,setAdding]=useState(false),[paying,setPaying]=useState<JobLabor|null>(null),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const total=items.reduce((sum,item)=>sum+item.amountCents,0),paid=items.filter(item=>item.status==="paid").reduce((sum,item)=>sum+item.amountCents,0),remaining=total-paid,done=()=>{setAdding(false);setPaying(null);router.refresh()};
  function remove(item:JobLabor){if(!window.confirm(`¿Quitar a “${item.workerName}” de este trabajo?`))return;setError("");startTransition(async()=>{const result=await deletePendingJobLaborAction(jobId,item.id);if(result.ok)router.refresh();else setError(result.error??"No se pudo eliminar.")})}
  return <div>
    <div className="mb-3 flex items-start justify-between gap-3"><span><span className="flex items-center gap-2"><UsersRound size={18} className="text-[var(--brand)]"/><h3 className="font-extrabold">Mano de obra</h3></span><p className="mt-1 text-xs text-[var(--muted)]">{items.length} {items.length===1?"trabajador":"trabajadores"} en este trabajo</p></span>{items.length>0&&<b className="shrink-0">{formatMoney(total)}</b>}</div>
    {items.length>0&&<div className="mb-3 grid grid-cols-2 gap-2 text-center text-sm"><div className="money-out-box rounded-xl border p-3"><small className="block text-[var(--muted)]">Ya pagado</small><b className="money-out">{formatMoney(paid)}</b></div><div className="money-pending money-out-box rounded-xl border p-3"><small className="block text-[var(--muted)]">Falta pagar</small><b>{formatMoney(remaining)}</b></div></div>}
    {items.length?<div className="mb-3 space-y-2">{items.map(item=><div className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={item.id}><div className="flex items-start gap-2"><span className="min-w-0 flex-1"><b className="block">{item.workerName}</b>{item.description&&<small className="block text-[var(--muted)]">{item.description}</small>}<small className="block text-[var(--muted)]">{item.status==="paid"?`Pagado ${formatDateOnly(item.paidOn)} · ${methods[item.paymentMethod??""]??"Otro"}`:`Pendiente · acordado ${formatDateOnly(item.agreedOn)}`}</small></span><b>{formatMoney(item.amountCents)}</b>{item.status==="pending"&&<button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-[var(--surface)]" aria-label={`Eliminar ${item.workerName}`} disabled={pending} onClick={()=>remove(item)}><Trash2 size={15}/></button>}</div>{item.status==="pending"&&<button type="button" className="btn-secondary mt-3 w-full" onClick={()=>setPaying(item)}><CheckCircle2 size={16}/>Marcar como pagado</button>}</div>)}</div>:<p className="mb-3 rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">Todavía no hay trabajadores registrados.</p>}
    {error&&<p role="alert" className="mb-2 text-xs font-bold">{error}</p>}
    <button type="button" className="btn-secondary w-full" onClick={()=>setAdding(true)}><Plus size={16}/>Agregar trabajador</button>
    {adding&&<LaborForm jobId={jobId} onClose={()=>setAdding(false)} onDone={done}/>} {paying&&<PayLaborForm jobId={jobId} item={paying} onClose={()=>setPaying(null)} onDone={done}/>} 
  </div>;
}
