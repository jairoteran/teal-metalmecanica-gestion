"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createHouseholdTransactionAction, deleteHouseholdTransactionAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { HouseholdTransaction } from "@/lib/data";
import { formatDateOnly, formatMoney, todayEcuador } from "@/lib/utils";

const expenseCategories=["Luz","Agua","Comida","Internet","Arriendo","Gas","Salud","Educación","Gastos del carro","Transporte","Ropa","Otros"];
const incomeCategories=["Sueldo","Dinero para la casa","Venta","Ayuda familiar","Otros ingresos"];

function HouseholdForm({onClose,onDone}:{onClose:()=>void;onDone:()=>void}){
  const[state,action,pending]=useActionState(createHouseholdTransactionAction,{ok:false}),[type,setType]=useState<"income"|"expense">("expense");
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  const categories=type==="expense"?expenseCategories:incomeCategories;
  return <form action={action} className="grid gap-4 sm:grid-cols-2">
    <div className="grid grid-cols-2 gap-2 sm:col-span-2"><button type="button" className={type==="expense"?"btn-primary":"btn-secondary"} onClick={()=>setType("expense")}><ArrowUpRight size={17}/>Pagué algo</button><button type="button" className={type==="income"?"btn-primary":"btn-secondary"} onClick={()=>setType("income")}><ArrowDownLeft size={17}/>Entró dinero</button></div>
    <input type="hidden" name="type" value={type}/>
    <label><span className="label mb-1 block">¿En qué fue?</span><select className="field" name="category" key={type} defaultValue={categories[0]}>{categories.map(category=><option value={category} key={category}>{category}</option>)}</select></label>
    <label><span className="label mb-1 block">Fecha</span><input className="field" type="date" name="date" required defaultValue={todayEcuador()}/></label>
    <label className="sm:col-span-2"><span className="label mb-1 block">Descripción</span><input className="field" name="description" required minLength={2}/></label>
    <label><span className="label mb-1 block">Valor (USD)</span><input className="field" name="amount" required inputMode="decimal" placeholder="0,00"/></label>
    <label><span className="label mb-1 block">Forma de pago</span><select className="field" name="paymentMethod" defaultValue="cash"><option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="deposit">Depósito</option><option value="card">Tarjeta</option><option value="other">Otro</option></select></label>
    <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)] sm:col-span-2">Este registro pertenece únicamente a la casa. No cambiará los valores del taller ni de ningún trabajo.</p>
    {state.error&&<p role="alert" className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-sm font-bold sm:col-span-2">{state.error}</p>}
    <div className="flex flex-wrap justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={pending}>{pending?"Guardando…":type==="expense"?"Guardar pago de la casa":"Guardar dinero recibido"}</button></div>
  </form>;
}

export function HouseholdManager({transactions,canDelete,showButton=true}:{transactions:HouseholdTransaction[];canDelete:boolean;showButton?:boolean}){
  const[open,setOpen]=useState(false),[deleting,setDeleting]=useState<HouseholdTransaction|null>(null),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const done=()=>{setOpen(false);router.refresh()};
  const remove=()=>{if(!deleting)return;setError("");startTransition(async()=>{const result=await deleteHouseholdTransactionAction(deleting.id);if(result.ok){setDeleting(null);router.refresh()}else setError(result.error??"No se pudo eliminar.")})};
  return <>
    {showButton&&<button type="button" className="btn-primary" onClick={()=>setOpen(true)}><Plus size={18}/>Registrar en la casa</button>}
    {open&&<OverlayPanel title="Nuevo movimiento de la casa" description="Registra un pago doméstico o dinero que entró al hogar." onClose={()=>setOpen(false)}><HouseholdForm onClose={()=>setOpen(false)} onDone={done}/></OverlayPanel>}
    {!showButton&&<div className="card mt-5 overflow-hidden"><div className="p-5"><h2 className="text-lg font-extrabold">Movimientos de la casa</h2><p className="text-sm text-[var(--muted)]">Ordenados desde el más reciente.</p></div>{transactions.length?<><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-y border-[var(--line)] bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-3 pl-5">Entró o salió</th><th>Detalle</th><th>Categoría</th><th>Fecha</th><th>Forma de pago</th><th className="text-right">Valor</th><th/></tr></thead><tbody>{transactions.map(item=><tr className="border-b border-[var(--line)] last:border-0" key={item.id}><td className="p-4 pl-5"><span className="inline-flex items-center gap-2 font-extrabold">{item.type==="income"?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>} {item.type==="income"?"Entró":"Salió"}</span></td><td><b>{item.description}</b></td><td>{item.category}</td><td>{formatDateOnly(item.date)}</td><td>{item.paymentMethod}</td><td className="text-right text-base font-extrabold">{item.type==="income"?"+":"−"}{formatMoney(item.amountCents)}</td><td className="pr-4">{canDelete&&<button type="button" className="grid size-10 place-items-center rounded-xl text-[#E1BABA] hover:bg-[#3A2025]" aria-label={`Eliminar ${item.description}`} title="Eliminar movimiento" onClick={()=>setDeleting(item)}><Trash2 size={17}/></button>}</td></tr>)}</tbody></table></div><div className="grid gap-3 border-t border-[var(--line)] p-3 md:hidden">{transactions.map(item=><article className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-4" key={item.id}><div className="flex items-start justify-between gap-3"><span className="inline-flex items-center gap-2 font-extrabold">{item.type==="income"?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>} {item.type==="income"?"Entró":"Salió"}</span><b className="text-lg">{item.type==="income"?"+":"−"}{formatMoney(item.amountCents)}</b></div><b className="mt-3 block">{item.description}</b><div className="mt-3 grid grid-cols-2 gap-3 text-sm"><span><small className="label block">Categoría</small><b className="mt-1 block">{item.category}</b></span><span><small className="label block">Fecha</small><b className="mt-1 block">{formatDateOnly(item.date)}</b></span><span><small className="label block">Forma de pago</small><b className="mt-1 block">{item.paymentMethod}</b></span>{canDelete&&<button type="button" className="btn-secondary self-end text-[#E1BABA]" onClick={()=>setDeleting(item)}><Trash2 size={16}/>Eliminar</button>}</div></article>)}</div></>:<div className="border-t border-[var(--line)] p-10 text-center"><h3 className="font-extrabold">Todavía no hay movimientos de la casa</h3><p className="mt-1 text-sm text-[var(--muted)]">Empieza registrando un pago de luz, agua o comida.</p></div>}</div>}
    {deleting&&<OverlayPanel title="Eliminar movimiento de la casa" description="Esta acción no se puede deshacer." onClose={()=>setDeleting(null)}><div className="rounded-xl bg-[var(--surface-muted)] p-4"><b>{deleting.description}</b><p className="mt-1 text-sm text-[var(--muted)]">{formatDateOnly(deleting.date)} · {formatMoney(deleting.amountCents)}</p></div>{error&&<p className="mt-3 text-sm font-bold text-[#E1BABA]" role="alert">{error}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setDeleting(null)}>Cancelar</button><button type="button" className="btn-primary border-[#7A3D44] bg-[#3A2025]" disabled={pending} onClick={remove}><Trash2 size={17}/>{pending?"Eliminando…":"Sí, eliminar"}</button></div></OverlayPanel>}
  </>;
}
