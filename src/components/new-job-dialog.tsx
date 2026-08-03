"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { JobForm } from "@/components/job-form";
import { OverlayPanel } from "@/components/overlay-panel";

export function NewJobDialog({clients,initialClientId="",label="Nuevo trabajo"}:{clients:Array<{id:string;name:string}>;initialClientId?:string;label?:string}){
  const[open,setOpen]=useState(false);
  return <><button type="button" className="btn-primary" onClick={()=>setOpen(true)}><Plus size={18}/>{label}</button>{open&&<OverlayPanel wide title="Nuevo trabajo" description="Completa los datos sin salir del listado." onClose={()=>setOpen(false)}><JobForm clients={clients} initialClientId={initialClientId} embedded onSaved={()=>setOpen(false)}/></OverlayPanel>}</>;
}
