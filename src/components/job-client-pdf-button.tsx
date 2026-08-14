"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import type { JobExtra, MovementRow, WorkspaceClient, WorkspaceJob } from "@/lib/data";

const money=(cents:number)=>new Intl.NumberFormat("es-EC",{style:"currency",currency:"USD",minimumFractionDigits:2}).format(cents/100);
const date=(value:string|null)=>value?new Intl.DateTimeFormat("es-EC",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${value.slice(0,10)}T12:00:00Z`)):"Sin fecha";
const safeName=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9_-]+/g,"-").replace(/^-|-$/g,"");
async function whiteLogoData(){
  const response=await fetch("/brand/teal-logo.png");if(!response.ok)throw new Error("logo");
  const bitmap=await createImageBitmap(await response.blob()),canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
  const context=canvas.getContext("2d");if(!context)throw new Error("logo");context.drawImage(bitmap,0,0);context.globalCompositeOperation="source-in";context.fillStyle="#ffffff";context.fillRect(0,0,canvas.width,canvas.height);bitmap.close();return canvas.toDataURL("image/png");
}

export function JobClientPdfButton({job,client,movements,extras}:{job:WorkspaceJob;client:WorkspaceClient;movements:MovementRow[];extras:JobExtra[]}){
  const[loading,setLoading]=useState(false),incomes=movements.filter(item=>item.type==="income"&&item.status==="confirmed"),balance=Math.max(job.agreedCents-job.receivedCents,0);
  async function download(){
    if(loading)return;setLoading(true);
    try{
      const[{jsPDF},logo]=await Promise.all([import("jspdf"),whiteLogoData()]),doc=new jsPDF({unit:"mm",format:"a4"});
      const left=16,right=194,width=178,ink=[17,33,45] as const,muted=[74,92,106] as const,line=[204,208,207] as const,brand=[6,20,27] as const;
      let y=16;
      const ensure=(height:number)=>{if(y+height<=280)return;doc.addPage();y=18};
      const heading=(title:string)=>{ensure(14);doc.setFillColor(...brand);doc.roundedRect(left,y,width,9,2,2,"F");doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text(title,left+4,y+6);doc.setTextColor(...ink);y+=14};
      const info=(label:string,value:string,x:number,w:number)=>{doc.setFont("helvetica","bold");doc.setFontSize(7.5);doc.setTextColor(...muted);doc.text(label.toUpperCase(),x,y);doc.setFont("helvetica","normal");doc.setFontSize(10);doc.setTextColor(...ink);const lines=doc.splitTextToSize(value||"No indicado",w);doc.text(lines,x,y+5);return lines.length};
      doc.setFillColor(...brand);doc.rect(0,0,210,46,"F");doc.addImage(logo,"PNG",16,7,26,31);doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(18);doc.text("TE&AL METALMECÁNICA",48,18);doc.setFontSize(12);doc.text("RESUMEN DEL TRABAJO",48,27);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.text(`Documento generado el ${date(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Guayaquil"}).format(new Date()))}`,48,35);doc.setTextColor(...ink);y=55;
      heading("CLIENTE");
      let lines=Math.max(info("Nombre o razón social",client.name,left,82),info("RUC o cédula",client.identification||"No indicado",108,86));y+=7+lines*4;
      lines=Math.max(info("Teléfono",client.phone||"No indicado",left,82),info("Correo electrónico",client.email||"No indicado",108,86));y+=7+lines*4;
      lines=info("Dirección",client.address||"No indicada",left,width);y+=7+lines*4;
      heading("TRABAJO");
      lines=Math.max(info("Trabajo",job.name,left,82),info("Código",job.code,108,86));y+=7+lines*4;
      lines=Math.max(info("Estado",job.status,left,82),info("Fecha de inicio",date(job.startDate),108,86));y+=7+lines*4;
      lines=info("Entrega prevista",date(job.due),left,width);y+=7+lines*4;
      heading("RESUMEN DE PAGOS");
      const cards=[{label:"Precio inicial",value:money(job.baseAgreedCents)},{label:"Trabajos extras",value:money(job.extraCents)},{label:"Precio total",value:money(job.agreedCents)},{label:"Total recibido",value:money(job.receivedCents)},{label:"Falta por cobrar",value:money(balance)}];
      cards.forEach((card,index)=>{const cardWidth=34,x=left+index*36;doc.setFillColor(index===4?229:241,index===4?235:244,index===4?238:244);doc.roundedRect(x,y,cardWidth,22,2,2,"F");doc.setFont("helvetica","bold");doc.setFontSize(6.5);doc.setTextColor(...muted);doc.text(card.label.toUpperCase(),x+2,y+6,{maxWidth:cardWidth-4});doc.setFontSize(9);doc.setTextColor(...ink);doc.text(card.value,x+2,y+17,{maxWidth:cardWidth-4})});y+=28;
      if(extras.length){heading("TRABAJOS EXTRAS");doc.setFontSize(8);for(const extra of extras){ensure(10);doc.setDrawColor(...line);doc.line(left,y+7,right,y+7);doc.setFont("helvetica","normal");doc.setTextColor(...ink);doc.text(date(extra.date),left,y+4);doc.text(doc.splitTextToSize(extra.description,90)[0],52,y+4);doc.setFont("helvetica","bold");doc.text(money(extra.amountCents),right,y+4,{align:"right"});y+=10}y+=3}
      heading("ANTICIPOS Y PAGOS RECIBIDOS");
      if(!incomes.length){doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(...muted);doc.text("Todavía no se han registrado pagos.",left,y+2);y+=10}else{doc.setFillColor(235,239,240);doc.rect(left,y,width,8,"F");doc.setFont("helvetica","bold");doc.setFontSize(7.5);doc.setTextColor(...ink);doc.text("FECHA",left+2,y+5);doc.text("DETALLE",48,y+5);doc.text("FORMA DE PAGO",132,y+5);doc.text("VALOR",right-2,y+5,{align:"right"});y+=8;for(const payment of incomes){ensure(11);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text(date(payment.date),left+2,y+6);doc.text(doc.splitTextToSize(payment.description,76)[0],48,y+6);doc.text(payment.paymentMethod,132,y+6);doc.setFont("helvetica","bold");doc.text(money(payment.amountCents),right-2,y+6,{align:"right"});doc.setDrawColor(...line);doc.line(left,y+10,right,y+10);y+=11}}
      ensure(25);y+=7;doc.setFillColor(...brand);doc.roundedRect(108,y,86,20,2,2,"F");doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(9);doc.text("SALDO PENDIENTE",112,y+7);doc.setFontSize(15);doc.text(money(balance),190,y+15,{align:"right"});
      const pages=doc.getNumberOfPages();for(let page=1;page<=pages;page++){doc.setPage(page);doc.setFont("helvetica","normal");doc.setFontSize(7);doc.setTextColor(...muted);doc.text("TE&AL Metalmecánica · Documento informativo para el cliente",left,290);doc.text(`Página ${page} de ${pages}`,right,290,{align:"right"})}
      doc.save(`Resumen-${safeName(job.name)||job.code}.pdf`);
    }finally{setLoading(false)}
  }
  return <button type="button" className="btn-secondary" disabled={loading} onClick={download}>{loading?<LoaderCircle className="animate-spin" size={17}/>:<Download size={17}/>}<span>{loading?"Preparando…":"Descargar PDF"}</span></button>;
}
