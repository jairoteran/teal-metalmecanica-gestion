"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { Archive, CalendarDays, Mail, MapPin, Pencil, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { archiveClientAction, createClientAction, updateClientAction } from "@/app/actions";
import { OverlayPanel } from "@/components/overlay-panel";
import type { WorkspaceClient } from "@/lib/data";
import { formatDateOnly, formatMoney } from "@/lib/utils";

function ClientEditor({client,onDone,onClose}:{client:WorkspaceClient|null;onDone:()=>void;onClose:()=>void}){
  const action=client?updateClientAction:createClientAction,[state,formAction,pending]=useActionState(action,{ok:false});
  useEffect(()=>{if(state.ok)onDone()},[state.ok,onDone]);
  return <OverlayPanel title={client?"Modificar cliente":"Nuevo cliente"} description="Los datos se usarán en sus trabajos, movimientos y reportes." onClose={onClose} headerAction={<button type="button" className="btn-primary px-3" disabled={pending} onClick={()=>document.querySelector<HTMLFormElement>("#client-editor-form")?.requestSubmit()}>{pending?"Guardando…":client?"Guardar cambios":"Crear cliente"}</button>}>
    <form id="client-editor-form" action={formAction} className="grid gap-4 sm:grid-cols-2">
      {client&&<input type="hidden" name="clientId" value={client.id}/>}
      <label className="sm:col-span-2"><span className="label mb-1 block">Nombre completo</span><input className="field" name="name" defaultValue={client?.name} required minLength={2}/></label>
      <label><span className="label mb-1 block">Identificación</span><input className="field" name="identification" defaultValue={client?.identification}/></label>
      <label><span className="label mb-1 block">Teléfono</span><input className="field" name="phone" defaultValue={client?.phone} required minLength={7}/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Correo</span><input className="field" type="email" name="email" defaultValue={client?.email}/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Dirección</span><input className="field" name="address" defaultValue={client?.address}/></label>
      <label className="sm:col-span-2"><span className="label mb-1 block">Notas</span><textarea className="field min-h-24" name="notes" defaultValue={client?.notes}/></label>
      {state.error&&<p role="alert" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-bold text-[#3f4c60] sm:col-span-2">{state.error}</p>}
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
    <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[880px] text-left text-sm"><thead className="border-b border-[var(--line)] bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-4">Cliente</th><th>Contacto</th><th>Cliente desde</th><th>Trabajos</th><th>Pendiente</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>
      {visible.map(client=><tr className="border-b border-[var(--line)] last:border-0" key={client.id}><td className="p-4"><b>{client.name}</b>{client.identification&&<small className="block text-[var(--muted)]">{client.identification}</small>}</td><td><span className="block">{client.phone}</span>{client.email&&<small className="flex items-center gap-1 text-[var(--muted)]"><Mail size={12}/>{client.email}</small>}{client.address&&<small className="flex max-w-56 items-center gap-1 truncate text-[var(--muted)]"><MapPin size={12}/>{client.address}</small>}</td><td><span className="inline-flex items-center gap-2"><CalendarDays size={16}/>{formatDateOnly(client.createdAt)}</span></td><td>{client.jobCount}</td><td className="font-bold">{formatMoney(Math.max(0,client.pendingCents))}</td><td><div className="flex justify-end gap-1">{canManage&&<><button type="button" aria-label={`Modificar ${client.name}`} title="Modificar cliente" className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-muted)]" onClick={()=>setEditing(client)}><Pencil size={17}/></button><button type="button" aria-label={`Eliminar ${client.name}`} title="Eliminar cliente" className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-muted)]" onClick={()=>setDeleting(client)}><Archive size={17}/></button></>}</div></td></tr>)}
      {visible.length===0&&<tr><td colSpan={6} className="p-10 text-center text-[var(--muted)]">No encontramos clientes con esa búsqueda.</td></tr>}
    </tbody></table></div></div>
    {editing&&<ClientEditor key={editing==="new"?"new":editing.id} client={editing==="new"?null:editing} onClose={close} onDone={done}/>}
    {deleting&&<OverlayPanel title="Eliminar cliente" description="Esta acción lo ocultará de los listados nuevos, pero conservará su historial." onClose={()=>setDeleting(null)}><div className="rounded-xl bg-[var(--surface-muted)] p-4"><b>{deleting.name}</b><p className="mt-2 text-sm text-[var(--muted)]">{deleting.jobCount?`Sus ${deleting.jobCount} trabajo${deleting.jobCount===1?"":"s"} y movimientos permanecerán guardados.`:"No tiene trabajos asociados."}</p></div><div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setDeleting(null)}>Cancelar</button><button type="button" className="btn-primary" disabled={pending} onClick={archive}>{pending?"Eliminando…":"Confirmar eliminación"}</button></div></OverlayPanel>}
  </>;
}
