"use client";

import { useRef, useState } from "react";
import { Camera, Eye, FileText, LoaderCircle, Paperclip, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { OverlayPanel } from "@/components/overlay-panel";
import { formatDateOnly } from "@/lib/utils";

export type ReceiptSummary={id:string;fileName:string;mimeType:string;createdAt?:string};

export function ReceiptManager({transactionId,transactionType,jobName,clientName,receipts}:{transactionId:string;transactionType:"income"|"expense";jobName:string;clientName:string;receipts:ReceiptSummary[]}){
  const camera=useRef<HTMLInputElement>(null),picker=useRef<HTMLInputElement>(null),router=useRouter();
  const[busy,setBusy]=useState(false),[error,setError]=useState(""),[viewer,setViewer]=useState<{receipt:ReceiptSummary;url:string}|null>(null);
  async function upload(files:FileList|null){
    if(!files?.length)return;setBusy(true);setError("");
    try{for(const file of Array.from(files)){const form=new FormData();form.append("file",file);form.append("transactionId",transactionId);form.append("transactionType",transactionType);const response=await fetch("/api/attachments",{method:"POST",body:form});const data=await response.json();if(!response.ok)throw new Error(data.error)}router.refresh()}
    catch(reason){setError(reason instanceof Error?reason.message:"No se pudo subir.")}finally{setBusy(false);if(camera.current)camera.current.value="";if(picker.current)picker.current.value=""}
  }
  async function preview(receipt:ReceiptSummary){
    setBusy(true);setError("");
    try{const response=await fetch(`/api/attachments?id=${encodeURIComponent(receipt.id)}`,{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error);setViewer({receipt,url:data.url})}
    catch(reason){setError(reason instanceof Error?reason.message:"No se pudo mostrar el comprobante.")}finally{setBusy(false)}
  }
  return <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3">
    <p className="mb-2 text-xs text-[var(--muted)]">Se guardará en <b className="text-[var(--ink)]">{jobName}</b> · {clientName}</p>
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-auto flex items-center gap-2 text-xs font-extrabold text-[var(--muted)]"><Paperclip size={15}/>{receipts.length?`${receipts.length} comprobante${receipts.length>1?"s":""} asociado${receipts.length>1?"s":""}`:"Sin comprobante asociado"}</span>
      <button type="button" className="receipt-button" disabled={busy} onClick={()=>camera.current?.click()}>{busy?<LoaderCircle className="animate-spin" size={15}/>:<Camera size={15}/>}Tomar foto</button>
      <button type="button" className="receipt-button" disabled={busy} onClick={()=>picker.current?.click()}><Upload size={15}/>Subir</button>
      <input ref={camera} className="sr-only" type="file" accept="image/*" capture="environment" aria-label="Tomar foto del comprobante" onChange={event=>upload(event.target.files)}/>
      <input ref={picker} className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" aria-label="Seleccionar comprobantes" onChange={event=>upload(event.target.files)}/>
    </div>
    {receipts.length>0&&<div className="mt-2 flex flex-wrap gap-2">{receipts.map(receipt=><button type="button" onClick={()=>preview(receipt)} disabled={busy} key={receipt.id} className="file-chip" aria-label={`Ver ${receipt.fileName}`}>{receipt.mimeType==="application/pdf"?<FileText size={14}/>:<Camera size={14}/>}<span className="max-w-36 truncate">{receipt.fileName}</span>{receipt.createdAt&&<small>{formatDateOnly(receipt.createdAt)}</small>}<Eye size={13}/></button>)}</div>}
    {error&&<p role="alert" className="mt-2 text-xs font-bold text-[var(--ink)]">{error}</p>}
    {viewer&&<OverlayPanel title={viewer.receipt.fileName} description={`${jobName} · ${clientName}`} onClose={()=>setViewer(null)}>
      {viewer.receipt.mimeType==="application/pdf"?<iframe src={viewer.url} title={viewer.receipt.fileName} className="h-[70vh] w-full rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]"/>:
      // eslint-disable-next-line @next/next/no-img-element
      <img src={viewer.url} alt={`Comprobante ${viewer.receipt.fileName}`} className="mx-auto max-h-[70vh] max-w-full rounded-xl object-contain"/>}
    </OverlayPanel>}
  </div>;
}
