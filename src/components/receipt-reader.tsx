"use client";
import { useState } from "react";
import { FileScan, LoaderCircle, Upload } from "lucide-react";
import type { ReceiptReading } from "@/domain/receipt";
import { formatMoney } from "@/lib/utils";

export function ReceiptReader({onRead}:{onRead?:(reading:ReceiptReading)=>void}){
  const[busy,setBusy]=useState(false),[error,setError]=useState(""),[reading,setReading]=useState<ReceiptReading|null>(null);
  async function read(file:File){setBusy(true);setError("");setReading(null);const form=new FormData();form.append("receipt",file);
    try{const response=await fetch("/api/receipts/read",{method:"POST",body:form}),data=await response.json();if(!response.ok)throw new Error(data.error);setReading(data);onRead?.(data)}catch(reason){setError(reason instanceof Error?reason.message:"No pudimos leer la imagen.")}finally{setBusy(false)}
  }
  return <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-muted)] p-4 sm:col-span-2">
    <div className="flex flex-wrap items-center justify-between gap-3"><span className="flex items-center gap-2"><FileScan size={19}/><span><b className="block text-sm">Leer comprobante automáticamente</b><small className="text-[var(--muted)]">La lectura solo rellena un borrador que puedes corregir.</small></span></span><label className="btn-secondary cursor-pointer">{busy?<LoaderCircle className="animate-spin" size={17}/>:<Upload size={17}/>} {busy?"Leyendo…":"Elegir foto"}<input className="sr-only" type="file" aria-label="Seleccionar comprobante para lectura automática" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event=>{const file=event.target.files?.[0];if(file)read(file)}}/></label></div>
    {reading&&<p className="mt-3 rounded-lg bg-[var(--surface)] p-3 text-xs"><b>Lectura sugerida:</b> {reading.issuer||"Emisor no detectado"} · {reading.amountCents?formatMoney(reading.amountCents):"Valor no detectado"} · {reading.date||"Fecha no detectada"}</p>}
    {error&&<p role="alert" className="mt-3 text-xs font-bold text-[var(--ink)]">{error}</p>}
  </div>;
}
