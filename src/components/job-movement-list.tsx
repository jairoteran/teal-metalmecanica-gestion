"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowDownLeft, ArrowUp, ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { reorderJobMovementsAction } from "@/app/actions";
import { ReceiptManager } from "@/components/receipt-manager";
import type { MovementRow } from "@/lib/data";
import { formatDateOnly, formatMoney } from "@/lib/utils";

export function JobMovementList({job,movements}:{job:{id:string;name:string;clientName:string};movements:MovementRow[]}){
  const[ordered,setOrdered]=useState(movements),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  function move(index:number,direction:-1|1){
    const target=index+direction;if(target<0||target>=ordered.length||pending)return;
    const previous=ordered,next=[...ordered];[next[index],next[target]]=[next[target],next[index]];setOrdered(next);setError("");
    startTransition(async()=>{const result=await reorderJobMovementsAction(job.id,next.map(({id,type})=>({id,type})));if(result.ok)router.refresh();else{setOrdered(previous);setError(result.error??"No se pudo guardar el orden.")}});
  }
  if(!ordered.length)return <div className="card p-8 text-center text-sm text-[var(--muted)]">Todavía no se ha registrado dinero en este trabajo.</div>;
  return <div className="space-y-3">
    <p className="text-xs text-[var(--muted)]">Usa las flechas para colocar los registros en el orden que prefieras.</p>
    {error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
    {ordered.map((movement,index)=><div className="card p-4" key={`${movement.type}-${movement.id}`}><div className="flex items-start gap-3">
      <span className="flex shrink-0 flex-col rounded-lg border border-[var(--line)] bg-[var(--surface)]"><button type="button" className="grid size-8 place-items-center disabled:opacity-25" aria-label={`Mover ${movement.description} hacia arriba`} disabled={index===0||pending} onClick={()=>move(index,-1)}><ArrowUp size={15}/></button><button type="button" className="grid size-8 place-items-center border-t border-[var(--line)] disabled:opacity-25" aria-label={`Mover ${movement.description} hacia abajo`} disabled={index===ordered.length-1||pending} onClick={()=>move(index,1)}><ArrowDown size={15}/></button></span>
      {movement.type==="income"?<ArrowDownLeft className="money-in shrink-0"/>:<ArrowUpRight className="money-out shrink-0"/>}<span className="min-w-0 flex-1"><small className={`font-bold ${movement.type==="income"?"money-in":"money-out"}`}>{movement.type==="income"?"ENTRÓ DINERO":"SALIÓ DINERO"} · {movement.movementLabel}</small><b className="mt-1 block">{movement.description}</b><small className="text-[var(--muted)]">{formatDateOnly(movement.date)} · {movement.paymentMethod}</small></span><b className={`shrink-0 text-lg ${movement.type==="income"?"money-in":"money-out"}`}>{movement.type==="income"?"+":"−"}{formatMoney(movement.amountCents)}</b>
    </div><ReceiptManager transactionId={movement.id} transactionType={movement.type} jobName={job.name} clientName={job.clientName} receipts={movement.receipts}/></div>)}
  </div>;
}
