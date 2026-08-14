"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createJobExtraAction, deleteJobExtraAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { JobExtra } from "@/lib/data";
import { formatDateOnly, formatMoney, todayEcuador } from "@/lib/utils";

function ExtraForm({jobId,onDone,onClose}:{jobId:string;onDone:()=>void;onClose:()=>void}){
  const[state,action,pending]=useActionState(createJobExtraAction,{ok:false});
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  return <OverlayPanel title="Agregar trabajo extra" description="Este valor se sumará al precio del trabajo y a lo que falta cobrar." onClose={onClose}>
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="jobId" value={jobId}/>
      <label className="sm:col-span-2"><span className="label mb-1 block">¿Qué trabajo extra hicieron?</span><input className="field" name="description" required minLength={2} placeholder="Describe el trabajo adicional"/></label>
      <label><span className="label mb-1 block">¿Cuánto cuesta?</span><input className="field" name="amount" required inputMode="decimal" placeholder="0,00"/></label>
      <label><span className="label mb-1 block">Fecha</span><input className="field" name="date" type="date" required defaultValue={todayEcuador()}/></label>
      <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)] sm:col-span-2">Esto no cuenta como dinero recibido. Solo aumenta el precio que debe pagar el cliente.</p>
      {state.error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={pending}>{pending?"Guardando…":"Guardar trabajo extra"}</button></div>
    </form>
  </OverlayPanel>;
}

export function JobExtrasManager({jobId,items}:{jobId:string;items:JobExtra[]}){
  const[open,setOpen]=useState(false),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const total=items.reduce((sum,item)=>sum+item.amountCents,0),done=()=>{setOpen(false);router.refresh()};
  function remove(item:JobExtra){
    if(!window.confirm(`¿Eliminar el trabajo extra “${item.description}”?`))return;
    setError("");startTransition(async()=>{const result=await deleteJobExtraAction(jobId,item.id);if(result.ok)router.refresh();else setError(result.error??"No se pudo eliminar.")});
  }
  return <div className="mt-5 border-t border-[var(--line)] pt-4">
    <div className="mb-3 flex items-start justify-between gap-3"><span><h3 className="font-extrabold">Trabajos extras</h3><p className="text-xs text-[var(--muted)]">Se suman al precio acordado inicialmente.</p></span>{items.length>0&&<b className="shrink-0">+{formatMoney(total)}</b>}</div>
    {items.length>0?<div className="mb-3 space-y-2">{items.map(item=><div className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={item.id}><span className="min-w-0 flex-1"><b className="block">{item.description}</b><small className="text-[var(--muted)]">{formatDateOnly(item.date)}</small></span><b>+{formatMoney(item.amountCents)}</b><button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-[var(--surface)]" aria-label={`Eliminar ${item.description}`} disabled={pending} onClick={()=>remove(item)}><Trash2 size={15}/></button></div>)}</div>:<p className="mb-3 rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">Todavía no hay trabajos extras.</p>}
    {error&&<p role="alert" className="mb-2 text-xs font-bold">{error}</p>}
    <button type="button" className="btn-secondary w-full" onClick={()=>setOpen(true)}><Plus size={16}/>Agregar trabajo extra</button>
    {open&&<ExtraForm jobId={jobId} onClose={()=>setOpen(false)} onDone={done}/>}
  </div>;
}
