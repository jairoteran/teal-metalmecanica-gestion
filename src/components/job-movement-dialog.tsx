"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { MovementForm } from "@/components/movement-form";
import { OverlayPanel } from "@/components/overlay-panel";

export function JobMovementDialog({job}:{job:{id:string;name:string;clientName:string;code:string}}){
  const[open,setOpen]=useState(false);
  return <><button type="button" className="btn-primary" onClick={()=>setOpen(true)}><Plus size={17}/>Registrar dinero recibido o gasto</button>{open&&<OverlayPanel title="Registrar dinero real del trabajo" description={`Guarda un anticipo recibido o un gasto que ya pagaste · ${job.name} · ${job.clientName}`} onClose={()=>setOpen(false)}><MovementForm jobs={[job]} defaultJobId={job.id} embedded onSaved={()=>setOpen(false)}/></OverlayPanel>}</>;
}
