import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Download, Plus, Search } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { StatusBadge } from "@/components/status-badge";
import { ReceiptManager } from "@/components/receipt-manager";
import { loadMovements } from "@/lib/data";
import { formatDateOnly, formatMoney } from "@/lib/utils";

export const dynamic="force-dynamic";
export default async function MovementsPage(){
  const movements=(await loadMovements()).map(movement=>({...movement,date:formatDateOnly(movement.date)}));
  return <PageFrame title="Movimientos por trabajo" description="Registra anticipos y pagos; clasifica los gastos como materiales, mano de obra u otros." action={<div className="flex gap-2"><Link href="/api/reports/csv" className="btn-secondary"><Download size={17}/>CSV</Link><Link href="/movimientos/nuevo" className="btn-primary"><Plus size={17}/>Registrar</Link></div>}>
    <div className="card mb-5 grid gap-3 p-3 md:grid-cols-[1fr_auto_auto]"><label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={18}/><input className="field field-with-icon" placeholder="Buscar movimiento, trabajo o cliente"/></label><select className="field md:w-44" aria-label="Filtrar por tipo"><option>Ingresos y gastos</option><option>Solo ingresos</option><option>Solo gastos</option></select><select className="field md:w-44" aria-label="Filtrar por comprobante"><option>Todos</option><option>Sin comprobante</option><option>Con comprobante</option></select></div>
    {movements.length===0?<div className="card p-10 text-center"><h2 className="font-extrabold">Aún no hay movimientos</h2><p className="mt-2 text-sm text-[var(--muted)]">Registra el primer ingreso o gasto para comenzar.</p></div>:<div className="grid gap-4 xl:grid-cols-2">{movements.map(movement=><article className="card p-4 md:p-5" key={`${movement.type}-${movement.id}`}>
      <div className="flex items-start gap-3"><span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${movement.type==="income"?"bg-[#d9e3ec] text-[#345d7d]":"bg-[#dce1e7] text-[#46566c]"}`}>{movement.type==="income"?<ArrowDownLeft size={21}/>:<ArrowUpRight size={21}/>}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">{movement.type==="income"?"Ingreso":"Gasto"} · {movement.movementLabel} · {movement.paymentMethod}</p><h2 className="mt-1 font-extrabold">{movement.description}</h2></div><b className={`text-lg ${movement.type==="income"?"text-[#345d7d]":"text-[var(--ink)]"}`}>{movement.type==="income"?"+":"−"}{formatMoney(movement.amountCents)}</b></div><p className="mt-2 text-sm text-[var(--muted)]"><span className="font-bold text-[var(--ink)]">{movement.jobName}</span> · {movement.clientName} · {movement.date}</p><div className="mt-2"><StatusBadge tone={movement.status==="confirmed"?"green":movement.status==="voided"?"red":"amber"}>{movement.status==="confirmed"?"Confirmado":movement.status==="voided"?"Anulado":"Pendiente"}</StatusBadge></div></div></div>
      <ReceiptManager transactionId={movement.id} transactionType={movement.type} jobName={movement.jobName} clientName={movement.clientName} receipts={movement.receipts}/>
    </article>)}</div>}
  </PageFrame>;
}
