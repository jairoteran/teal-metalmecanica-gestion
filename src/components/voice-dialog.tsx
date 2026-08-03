"use client";

import { useState } from "react";
import { Mic } from "lucide-react";
import { OverlayPanel } from "@/components/overlay-panel";
import { VoiceRecorder } from "@/components/voice-recorder";

export function VoiceDialog({mobile=false}:{mobile?:boolean}) {
  const [open,setOpen]=useState(false);
  const trigger=mobile
    ? <button type="button" onClick={()=>setOpen(true)} className="flex flex-col items-center justify-center gap-1 text-[10px] font-extrabold text-[var(--brand)]"><span className="grid size-10 place-items-center rounded-full bg-[var(--accent)] text-[#111318]"><Mic size={21}/></span>Voz</button>
    : <button type="button" onClick={()=>setOpen(true)} className="btn-primary text-sm"><Mic size={17}/>Registrar por voz</button>;

  return <>{trigger}{open&&<OverlayPanel title="Registrar por voz" description="Habla, revisa y confirma sin salir de la pantalla actual." onClose={()=>setOpen(false)}><VoiceRecorder embedded/></OverlayPanel>}</>;
}
