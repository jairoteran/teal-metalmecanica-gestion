"use client";

import { useCallback, useEffect, useState } from "react";
import { Database } from "lucide-react";

type Status="checking"|"connected"|"disconnected";
const labels:Record<Status,string>={checking:"Comprobando conexión con la base de datos",connected:"Base de datos conectada",disconnected:"Sin conexión con la base de datos"};

export function DatabaseConnectionStatus(){
  const[status,setStatus]=useState<Status>("checking");
  const check=useCallback(async()=>{if(!navigator.onLine){setStatus("disconnected");return}setStatus(current=>current==="connected"?current:"checking");try{const response=await fetch("/api/health/database",{cache:"no-store"});setStatus(response.ok?"connected":"disconnected")}catch{setStatus("disconnected")}},[]);
  useEffect(()=>{const initial=window.setTimeout(check,0),timer=window.setInterval(check,60_000),online=()=>void check(),offline=()=>setStatus("disconnected");window.addEventListener("online",online);window.addEventListener("offline",offline);return()=>{window.clearTimeout(initial);window.clearInterval(timer);window.removeEventListener("online",online);window.removeEventListener("offline",offline)}},[check]);
  return <span role="status" aria-label={labels[status]} title={labels[status]} className="relative grid size-9 place-items-center rounded-xl border border-[var(--line)] bg-[#06141B] text-[var(--muted)]"><Database size={15}/><span className={`absolute right-1 top-1 size-2 rounded-full ${status==="connected"?"bg-[var(--money-in)]":status==="disconnected"?"bg-[var(--money-out)]":"animate-pulse bg-[var(--muted)]"}`}/></span>;
}
