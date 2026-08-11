"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function OverlayPanel({title,description,onClose,children,wide=false,extraWide=false,footer,headerAction,rootClassName=""}:{title:string;description?:string;onClose:()=>void;children:ReactNode;wide?:boolean;extraWide?:boolean;footer?:ReactNode;headerAction?:ReactNode;rootClassName?:string}){
  const mounted=useSyncExternalStore(()=>()=>{},()=>true,()=>false);
  useEffect(()=>{
    const close=(event:KeyboardEvent)=>{if(event.key==="Escape")onClose()};
    document.addEventListener("keydown",close);document.body.style.overflow="hidden";
    return()=>{document.removeEventListener("keydown",close);document.body.style.overflow=""};
  },[onClose]);
  if(!mounted)return null;
  return createPortal(<div className={`fixed left-0 top-0 z-50 isolate flex h-dvh w-screen bg-[#06141B]/75 p-3 backdrop-blur-sm ${rootClassName}`} role="dialog" aria-modal="true" aria-label={title}>
    <button className="absolute inset-0 z-0 cursor-default" aria-label="Cerrar ventana" onClick={onClose}/>
    <section data-overlay-panel className={`relative z-10 m-auto flex h-[calc(100dvh-1.5rem)] min-w-0 w-[calc(100vw-1.5rem)] ${extraWide?"sm:max-w-6xl":wide?"sm:max-w-3xl":"sm:max-w-2xl"} flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl sm:h-auto sm:max-h-[92vh]`}>
      <header className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0"><h2 className="text-xl font-extrabold">{title}</h2>{description&&<p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}</div>
        <div className="flex shrink-0 items-center justify-end gap-2">{headerAction}<button type="button" className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--line)] bg-[var(--surface-muted)]" aria-label="Cerrar" onClick={onClose}><X size={19}/></button></div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      {footer&&<footer className="relative z-20 shrink-0 border-t border-[var(--line)] bg-[var(--surface)] p-4">{footer}</footer>}
    </section>
  </div>,document.body);
}
