import { notFound } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ContactRound } from "lucide-react";
import { BudgetManager } from "@/components/budget-manager";
import { JobCompletionButton } from "@/components/job-completion-button";
import { PageFrame } from "@/components/page-frame";
import { ReceiptManager } from "@/components/receipt-manager";
import { StatusBadge } from "@/components/status-badge";
import { loadJobBudgetItems, loadJobsWorkspace, loadMovements } from "@/lib/data";
import { formatDateOnly, formatMoney } from "@/lib/utils";

export const dynamic="force-dynamic";
export default async function JobDetail({params}:{params:Promise<{id:string}>}){
  const{id}=await params,[workspace,movements,budgetItems]=await Promise.all([loadJobsWorkspace(),loadMovements(),loadJobBudgetItems(id)]);
  const job=workspace.jobs.find(item=>item.id===id);if(!job)notFound();
  const activity=movements.filter(movement=>movement.jobId===job.id),available=job.receivedCents-job.spentCents,estimated=job.budgetCents===null?null:job.agreedCents-job.budgetCents;
  const balance=Math.max(job.agreedCents-job.receivedCents,0);
  return <PageFrame title={job.name} description={`${job.code} · ${job.clientName}`} action={<div className="flex flex-wrap items-center gap-2"><StatusBadge tone={job.status==="Terminado"?"gray":"green"}>{job.status}</StatusBadge>{job.status!=="Terminado"&&<JobCompletionButton jobId={job.id} balanceCents={balance}/>}</div>}>
    <section className="mb-4 grid gap-3 md:grid-cols-2"><article className="card flex items-center gap-3 p-4"><CalendarDays className="text-[var(--brand)]"/><span><small className="label block">Inicio por anticipo</small><b>{formatDateOnly(job.startDate)}</b></span></article><article className="card flex items-center gap-3 p-4"><CalendarDays className="text-[var(--accent)]"/><span><small className="label block">Entrega estimada y cobro del saldo</small><b>{formatDateOnly(job.due)}</b></span></article></section>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[["Valor acordado",job.agreedCents],["Total recibido",job.receivedCents],["Total gastado",job.spentCents],["Saldo por cobrar",job.agreedCents-job.receivedCents]].map(([label,value])=><article className="card p-4" key={label}><span className="label">{label}</span><b className="mt-2 block text-xl">{formatMoney(value as number)}</b></article>)}</section>
    <section className="mt-5 grid gap-5 xl:grid-cols-[.72fr_1.28fr]"><article className="card h-fit p-5"><div className="flex items-center gap-2"><ContactRound className="text-[var(--brand)]"/><h2 className="font-extrabold">Cliente y plan de pago</h2></div><div className="mt-4 rounded-xl bg-[var(--surface-muted)] p-4"><b>{job.clientName}</b><p className="mt-1 text-xs text-[var(--muted)]">Anticipo acordado: {job.advancePercent}% · Saldo en la entrega: {100-job.advancePercent}%.</p></div><div className="mt-4 space-y-3 text-sm"><div className="flex justify-between"><span>Costo estimado del trabajo</span><b>{job.budgetCents===null?"Sin definir":formatMoney(job.budgetCents)}</b></div><div className="flex justify-between"><span>Dinero disponible</span><b>{formatMoney(available)}</b></div><div className="flex justify-between"><span>Ganancia estimada</span><b>{estimated===null?"Sin costo estimado":formatMoney(estimated)}</b></div><div className="flex justify-between"><span>Ganancia real actual</span><b>{formatMoney(available)}</b></div></div><BudgetManager jobId={job.id} items={budgetItems}/></article>
      <article><div className="mb-3 flex items-end justify-between"><div><h2 className="text-lg font-extrabold">Movimientos del trabajo</h2><p className="text-xs text-[var(--muted)]">Anticipos, pagos y gastos ordenados por fecha</p></div></div>{activity.length===0?<div className="card p-8 text-center text-sm text-[var(--muted)]">Todavía no existen movimientos para este trabajo.</div>:<div className="space-y-3">{activity.map(movement=><div className="card p-4" key={`${movement.type}-${movement.id}`}><div className="flex items-start gap-3">{movement.type==="income"?<ArrowDownLeft className="text-[#345d7d]"/>:<ArrowUpRight className="text-[#46566c]"/>}<span className="min-w-0 flex-1"><b className="block">{movement.description}</b><small className="text-[var(--muted)]">{movement.movementLabel} · {formatDateOnly(movement.date)} · {movement.paymentMethod}</small></span><b>{movement.type==="income"?"+":"−"}{formatMoney(movement.amountCents)}</b></div><ReceiptManager transactionId={movement.id} transactionType={movement.type} jobName={job.name} clientName={job.clientName} receipts={movement.receipts}/></div>)}</div>}</article>
    </section>
  </PageFrame>;
}
