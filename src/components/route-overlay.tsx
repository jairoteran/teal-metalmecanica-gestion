"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { OverlayPanel } from "@/components/overlay-panel";

export function RouteOverlay({title,description,closeHref,children}:{title:string;description?:string;closeHref:string;children:ReactNode}){
  const router=useRouter(),close=()=>router.replace(closeHref,{scroll:false});
  return <OverlayPanel extraWide title={title} description={description} onClose={close}>{children}</OverlayPanel>;
}
