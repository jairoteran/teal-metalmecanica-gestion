"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { archiveJobAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";

export function JobDeleteButton({jobId,jobName,closeHref="/trabajos"}:{jobId:string;jobName:string;closeHref?:string}){
  const[open,setOpen]=useState(false),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const remove=()=>startTransition(async()=>{setError("");const result=await archiveJobAction(jobId);if(result.ok){setOpen(false);router.replace(closeHref,{scroll:false});router.refresh()}else setError(result.error??"No se pudo eliminar el trabajo.")});
  return <><button type="button" className="btn-secondary border-[#7a1f1f]/40 text-[#7a1f1f] hover:bg-[#7a1f1f]/10" onClick={()=>setOpen(true)}><Trash2 size={17}/>Eliminar trabajo</button>{open&&<OverlayPanel title="Eliminar trabajo" description="Confirma antes de quitarlo de los listados." onClose={()=>setOpen(false)}><div className="rounded-xl bg-[var(--surface-muted)] p-4"><b className="block">{jobName}</b><p className="mt-2 text-sm text-[var(--muted)]">El trabajo dejará de aparecer, pero conservaremos sus anticipos, gastos y comprobantes para no perder el historial financiero.</p></div>{error&&<p className="mt-3 text-sm font-bold text-[#7a1f1f]" role="alert">{error}</p>}<div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="btn-secondary" disabled={pending} onClick={()=>setOpen(false)}>Cancelar</button><button type="button" className="btn-primary bg-[#7a1f1f] hover:bg-[#5f1717]" disabled={pending} onClick={remove}><Trash2 size={17}/>{pending?"Eliminando…":"Sí, eliminar trabajo"}</button></div></OverlayPanel>}</>;
}
