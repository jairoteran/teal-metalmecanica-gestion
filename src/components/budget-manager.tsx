"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createBudgetItemAction, deleteBudgetItemAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { BudgetItem } from "@/lib/data";
import { formatMoney } from "@/lib/utils";

function BudgetItemForm({jobId,onDone,onClose}:{jobId:string;onDone:()=>void;onClose:()=>void}){
  const[state,action,pending]=useActionState(createBudgetItemAction,{ok:false});
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  return <OverlayPanel title="Agregar material o costo" description="Anota algo que vas a comprar o pagar para terminar este trabajo." onClose={onClose}>
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="jobId" value={jobId}/>
      <label className="sm:col-span-2"><span className="label mb-1 block">Material o servicio</span><input className="field" name="description" required minLength={2} placeholder="Ej. Tubo galvanizado de 2 pulgadas"/></label>
      <label><span className="label mb-1 block">Cantidad</span><input className="field" name="quantity" required inputMode="decimal" defaultValue="1"/></label>
      <label><span className="label mb-1 block">Cómo se mide</span><select className="field" name="unit" defaultValue="unidad"><option value="unidad">Unidad</option><option value="metro">Metro</option><option value="kilogramo">Kilogramo</option><option value="día">Día</option><option value="servicio">Servicio</option><option value="global">Global</option></select></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Costo por unidad (USD)</span><input className="field" name="unitPrice" required inputMode="decimal" placeholder="0,00"/></label>
      <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)] sm:col-span-2">El costo estimado del trabajo se actualizará automáticamente al sumar todos los materiales y servicios.</p>
      {state.error&&<p role="alert" className="text-sm font-bold text-[#3f4c60] sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={pending}>{pending?"Guardando…":"Guardar costo"}</button></div>
    </form>
  </OverlayPanel>;
}

export function BudgetManager({jobId,items}:{jobId:string;items:BudgetItem[]}){
  const[open,setOpen]=useState(false),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const done=()=>{setOpen(false);router.refresh()};
  function remove(item:BudgetItem){if(!window.confirm(`¿Eliminar “${item.description}” de los costos previstos?`))return;setError("");startTransition(async()=>{const result=await deleteBudgetItemAction(jobId,item.id);if(result.ok)router.refresh();else setError(result.error??"No se pudo eliminar.")})}
  return <div className="mt-5 border-t border-[var(--line)] pt-4">
    <div className="mb-3"><h3 className="font-extrabold">Materiales y costos previstos</h3><p className="text-xs text-[var(--muted)]">{items.length?`${items.length} material${items.length===1?" o servicio":"es o servicios"} agregado${items.length===1?"":"s"}`:"Aún no has agregado materiales o servicios."}</p></div>
    {items.length>0&&<div className="mb-3 space-y-2">{items.map(item=><div className="flex items-center gap-2 rounded-xl bg-[var(--surface-muted)] p-3 text-sm" key={item.id}><span className="min-w-0 flex-1"><b className="block truncate">{item.description}</b><small className="text-[var(--muted)]">{item.quantity} {item.unit} × {formatMoney(item.unitPriceCents)}</small></span><b>{formatMoney(item.totalCents)}</b><button type="button" className="grid size-9 place-items-center rounded-lg hover:bg-[var(--surface)]" aria-label={`Eliminar ${item.description}`} disabled={pending} onClick={()=>remove(item)}><Trash2 size={15}/></button></div>)}</div>}
    {error&&<p role="alert" className="mb-2 text-xs font-bold text-[#3f4c60]">{error}</p>}
    <button type="button" className="btn-secondary w-full" onClick={()=>setOpen(true)}><Plus size={16}/>Agregar material o costo</button>
    {open&&<BudgetItemForm jobId={jobId} onClose={()=>setOpen(false)} onDone={done}/>}
  </div>;
}
