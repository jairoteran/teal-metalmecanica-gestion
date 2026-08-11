"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createJobAction } from "@/app/actions";
import { todayEcuador } from "@/lib/utils";

export function JobForm({clients,initialClientId="",embedded=false,onSaved}:{clients:Array<{id:string;name:string}>;initialClientId?:string;embedded?:boolean;onSaved?:()=>void}){
  const[state,action,pending]=useActionState(createJobAction,{ok:false}),router=useRouter();
  const[agreed,setAgreed]=useState(""),[advancePercent,setAdvancePercent]=useState("50");
  const paymentPlan=useMemo(()=>{const total=Math.round((Number(agreed.replace(",","."))||0)*100),advance=Math.round(total*Number(advancePercent)/100);return{advance,balance:total-advance}},[agreed,advancePercent]);
  useEffect(()=>{if(!state.ok)return;router.refresh();if(embedded)onSaved?.();else router.push("/trabajos")},[state.ok,embedded,onSaved,router]);
  return <form action={action} className={embedded?"grid gap-4 sm:grid-cols-2":"card mx-auto grid w-full max-w-3xl gap-4 p-5 sm:grid-cols-2"}>
    <label className="sm:col-span-2"><span className="label mb-1 block">Cliente</span><select name="clientId" className="field" required defaultValue={initialClientId}><option value="">Selecciona un cliente</option>{clients.map(client=><option value={client.id} key={client.id}>{client.name}</option>)}</select><small className="mt-1 block text-[var(--muted)]">Cada trabajo debe pertenecer a un cliente.</small></label>
    <label><span className="label mb-1 block">Nombre corto</span><input name="name" className="field" required minLength={2}/></label>
    <label><span className="label mb-1 block">Valor acordado (USD)</span><input name="agreed" className="field" inputMode="decimal" value={agreed} onChange={event=>setAgreed(event.target.value)} placeholder="0,00" required/></label>
    <label><span className="label mb-1 block">Forma de pago</span><select name="advancePercent" className="field" value={advancePercent} onChange={event=>setAdvancePercent(event.target.value)}><option value="50">50% anticipo · 50% entrega</option><option value="60">60% anticipo · 40% entrega</option><option value="40">40% anticipo · 60% entrega</option><option value="70">70% anticipo · 30% entrega</option></select></label>
    <div className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-muted)] p-3 sm:col-span-2"><span><small className="label block">Anticipo a registrar</small><b>{new Intl.NumberFormat("es-EC",{style:"currency",currency:"USD"}).format(paymentPlan.advance/100)}</b></span><span><small className="label block">Saldo en la entrega</small><b>{new Intl.NumberFormat("es-EC",{style:"currency",currency:"USD"}).format(paymentPlan.balance/100)}</b></span></div>
    <label><span className="label mb-1 block">Costo estimado del trabajo (USD)</span><input name="budget" className="field" inputMode="decimal" placeholder="0,00"/><small className="mt-1 block text-[var(--muted)]">Es lo que calculas gastar en materiales y servicios.</small></label>
    <label><span className="label mb-1 block">Fecha del anticipo e inicio</span><input name="startDate" className="field" type="date" required defaultValue={todayEcuador()}/><small className="mt-1 block text-[var(--muted)]">El trabajo comienza cuando se recibe el anticipo.</small></label>
    <label><span className="label mb-1 block">Entrega estimada y fecha del saldo</span><input name="deliveryDate" className="field" type="date" required/><small className="mt-1 block text-[var(--muted)]">El porcentaje restante se cobra al entregar.</small></label>
    <label><span className="label mb-1 block">Forma de recibir el anticipo</span><select name="paymentMethod" className="field"><option value="transfer">Transferencia</option><option value="cash">Efectivo</option><option value="deposit">Depósito</option><option value="check">Cheque</option><option value="other">Otro</option></select></label>
    <label className="sm:col-span-2"><span className="label mb-1 block">Descripción</span><textarea name="description" className="field min-h-24"/></label>
    {state.error&&<p role="alert" className="rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-sm text-[var(--ink)] sm:col-span-2">{state.error}</p>}
    <div className="flex justify-end gap-2 sm:col-span-2"><button type="reset" className="btn-secondary">Limpiar</button><button disabled={pending} className="btn-primary">{pending?"Guardando…":"Guardar trabajo"}</button></div>
  </form>;
}
