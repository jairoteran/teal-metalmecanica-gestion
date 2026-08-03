"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { completeJobAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import { formatMoney, todayEcuador } from "@/lib/utils";

export function JobCompletionButton({jobId,balanceCents}:{jobId:string;balanceCents:number}){
  const[open,setOpen]=useState(false),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const submit=(form:FormData)=>startTransition(async()=>{setError("");const result=await completeJobAction({ok:false},form);if(result.ok){setOpen(false);router.refresh()}else setError(result.error??"No se pudo terminar el trabajo.")});
  return <><button type="button" className="btn-primary" onClick={()=>setOpen(true)}><CheckCircle2 size={17}/>Marcar terminado</button>{open&&<OverlayPanel title="Terminar trabajo" description="Registra la entrega real del trabajo." onClose={()=>setOpen(false)}><form action={submit} className="space-y-4"><input type="hidden" name="jobId" value={jobId}/><div className="rounded-xl bg-[var(--surface-muted)] p-4"><b>{balanceCents>0?`Queda un saldo de ${formatMoney(balanceCents)}.`:"El trabajo ya está completamente cobrado."}</b><p className="mt-1 text-sm text-[var(--muted)]">{balanceCents>0?"Al terminarlo se creará automáticamente una cuenta por cobrar para este cliente.":"Sólo se registrará la fecha de entrega."}</p></div><label><span className="label mb-1 block">Fecha real de entrega</span><input className="field" type="date" name="completionDate" required defaultValue={todayEcuador()}/></label>{error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}<div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Cancelar</button><button className="btn-primary" disabled={pending}>{pending?"Terminando…":"Confirmar entrega"}</button></div></form></OverlayPanel>}</>;
}
