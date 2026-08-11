"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { CalendarDays, Mail, MapPin, Pencil, Phone, Plus, ReceiptText, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { archiveClientAction, createClientAction, updateClientAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { WorkspaceClient } from "@/lib/data";
import { formatDateOnly, formatMoney } from "@/lib/utils";

function ClientEditor({client,onDone,onClose}:{client:WorkspaceClient|null;onDone:()=>void;onClose:()=>void}){
  const action=client?updateClientAction:createClientAction,[state,formAction,pending]=useActionState(action,{ok:false});
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  return <OverlayPanel title={client?"Modificar cliente":"Nuevo cliente"} description="Guarda sus datos una sola vez para usarlos en trabajos y facturas." onClose={onClose} headerAction={<button type="button" className="btn-primary px-3" disabled={pending} onClick={()=>document.querySelector<HTMLFormElement>("#client-editor-form")?.requestSubmit()}>{pending?"Guardando…":client?"Guardar cambios":"Crear cliente"}</button>}>
    <form id="client-editor-form" action={formAction} className="grid gap-4 sm:grid-cols-2">
      {client&&<input type="hidden" name="clientId" value={client.id}/>}
      <div className="flex items-center gap-3 rounded-xl bg-[var(--brand-soft)] p-3 sm:col-span-2"><ReceiptText className="shrink-0 text-[var(--brand)]"/><span><b className="block">Datos de facturación</b><small className="text-[var(--muted)]">Escribe aquí la información que debe aparecer en la factura del cliente.</small></span></div>
      <label className="sm:col-span-2"><span className="label mb-1 block">Nombre o razón social</span><input className="field" name="name" autoComplete="organization" defaultValue={client?.name} required minLength={2} placeholder="Persona o empresa a quien se factura"/></label>
      <label><span className="label mb-1 block">RUC o cédula</span><input className="field" name="identification" inputMode="numeric" defaultValue={client?.identification}/><small className="mt-1 block text-[var(--muted)]">Déjalo vacío si todavía no te lo entregan.</small></label>
      <label><span className="label mb-1 block">Teléfono</span><input className="field" type="tel" name="phone" autoComplete="tel" defaultValue={client?.phone} required minLength={7}/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Correo para enviar la factura</span><input className="field" type="email" name="email" autoComplete="email" defaultValue={client?.email} placeholder="cliente@correo.com"/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Dirección para la factura</span><input className="field" name="address" autoComplete="street-address" defaultValue={client?.address} placeholder="Ciudad, sector, calle y número"/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Notas</span><textarea className="field min-h-24" name="notes" defaultValue={client?.notes}/></label>
      {state.error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold text-[var(--ink)] sm:col-span-2">{state.error}</p>}
    </form>
  </OverlayPanel>;
}

export function ClientsManager({clients,canManage}:{clients:WorkspaceClient[];canManage:boolean}){
  const[query,setQuery]=useState(""),[editing,setEditing]=useState<WorkspaceClient|null|"new">(null),[deleting,setDeleting]=useState<WorkspaceClient|null>(null),[error,setError]=useState(""),[pending,startTransition]=useTransition(),router=useRouter();
  const visible=useMemo(()=>{const term=query.trim().toLocaleLowerCase("es");return term?clients.filter(client=>[client.name,client.phone,client.email,client.identification].some(value=>value.toLocaleLowerCase("es").includes(term))):clients},[clients,query]);
  const close=()=>setEditing(null),done=()=>{setEditing(null);router.refresh()};
  function archive(){if(!deleting)return;setError("");startTransition(async()=>{const result=await archiveClientAction(deleting.id);if(result.ok){setDeleting(null);router.refresh()}else setError(result.error??"No se pudo eliminar.")})}
  return <>
    <div className="card mb-4 flex flex-wrap gap-3 p-3"><label className="relative min-w-60 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={18}/><input className="field field-with-icon" placeholder="Buscar cliente" value={query} onChange={event=>setQuery(event.target.value)}/></label>{canManage&&<button className="btn-primary" type="button" onClick={()=>setEditing("new")}><Plus size={18}/>Nuevo cliente</button>}</div>
    {error&&<p role="alert" className="mb-3 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-sm font-bold">{error}</p>}
    <div className="card hidden overflow-hidden md:block"><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead className="border-b border-[var(--line)] bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-4">Nombre o razón social</th><th>Datos de facturación</th><th>Cliente desde</th><th>Trabajos</th><th>Falta cobrar</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>
      {visible.map(client=><tr className="border-b border-[var(--line)] last:border-0" key={client.id}><td className="p-4"><b>{client.name}</b><small className="mt-1 block text-[var(--muted)]">RUC/Cédula: {client.identification||"Sin registrar"}</small></td><td><span className="flex items-center gap-1"><Phone size={13}/>{client.phone}</span><small className="mt-1 flex items-center gap-1 text-[var(--muted)]"><Mail size={12}/>{client.email||"Sin correo"}</small><small className="flex max-w-72 items-center gap-1 truncate text-[var(--muted)]"><MapPin size={12}/>{client.address||"Sin dirección"}</small></td><td><span className="inline-flex items-center gap-2"><CalendarDays size={16}/>{formatDateOnly(client.createdAt)}</span></td><td>{client.jobCount}</td><td className="font-bold">{formatMoney(Math.max(0,client.pendingCents))}</td><td className="pr-4"><div className="flex justify-end gap-1">{canManage&&<><button type="button" aria-label={`Modificar ${client.name}`} title="Modificar cliente" className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-muted)]" onClick={()=>setEditing(client)}><Pencil size={17}/></button><button type="button" aria-label={`Eliminar ${client.name}`} title="Eliminar cliente" className="grid size-10 place-items-center rounded-xl text-[#7a1f1f] hover:bg-[#7a1f1f]/10" onClick={()=>setDeleting(client)}><Trash2 size={18}/></button></>}</div></td></tr>)}
      {visible.length===0&&<tr><td colSpan={6} className="p-10 text-center text-[var(--muted)]">No encontramos clientes con esa búsqueda.</td></tr>}
    </tbody></table></div></div>
    <div className="grid gap-3 md:hidden">
      {visible.map(client=><article className="card p-4" key={client.id}>
        <div className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block truncate text-base">{client.name}</b><small className="mt-1 block text-[var(--muted)]">RUC/Cédula: {client.identification||"Sin registrar"}</small></span><span className="rounded-lg bg-[var(--surface-muted)] px-2 py-1 text-xs font-extrabold">{client.jobCount} trabajo{client.jobCount===1?"":"s"}</span></div>
        <div className="mt-4 grid gap-2 rounded-xl bg-[var(--surface-muted)] p-3 text-sm"><span className="flex items-center gap-2"><Phone className="shrink-0 text-[var(--muted)]" size={15}/>{client.phone}</span><span className="flex min-w-0 items-center gap-2"><Mail className="shrink-0 text-[var(--muted)]" size={15}/><span className="truncate">{client.email||"Sin correo"}</span></span><span className="flex min-w-0 items-center gap-2"><MapPin className="shrink-0 text-[var(--muted)]" size={15}/><span className="truncate">{client.address||"Sin dirección"}</span></span></div>
        <div className="mt-4 grid grid-cols-2 gap-3"><span><small className="label block">Cliente desde</small><b className="mt-1 flex items-center gap-1 text-sm"><CalendarDays size={14}/>{formatDateOnly(client.createdAt)}</b></span><span className="text-right"><small className="label block">Falta cobrar</small><b className="mt-1 block">{formatMoney(Math.max(0,client.pendingCents))}</b></span></div>
        {canManage&&<div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--line)] pt-3"><button type="button" aria-label={`Modificar ${client.name}`} className="btn-secondary" onClick={()=>setEditing(client)}><Pencil size={16}/>Modificar</button><button type="button" aria-label={`Eliminar ${client.name}`} className="btn-secondary text-[#E1BABA]" onClick={()=>setDeleting(client)}><Trash2 size={17}/>Eliminar</button></div>}
      </article>)}
      {visible.length===0&&<div className="card p-8 text-center text-sm text-[var(--muted)]">No encontramos clientes con esa búsqueda.</div>}
    </div>
    {editing&&<ClientEditor key={editing==="new"?"new":editing.id} client={editing==="new"?null:editing} onClose={close} onDone={done}/>}
    {deleting&&<OverlayPanel title="Eliminar cliente" description="Esta acción lo ocultará de los listados nuevos, pero conservará su historial." onClose={()=>setDeleting(null)}><div className="rounded-xl bg-[var(--surface-muted)] p-4"><b>{deleting.name}</b><p className="mt-2 text-sm text-[var(--muted)]">{deleting.jobCount?`Sus ${deleting.jobCount} trabajo${deleting.jobCount===1?"":"s"} y movimientos permanecerán guardados.`:"No tiene trabajos asociados."}</p></div><div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setDeleting(null)}>Cancelar</button><button type="button" className="btn-primary" disabled={pending} onClick={archive}>{pending?"Eliminando…":"Confirmar eliminación"}</button></div></OverlayPanel>}
  </>;
}
