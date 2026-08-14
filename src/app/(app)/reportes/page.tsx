import Link from "next/link";
import { ChevronRight, Download } from "lucide-react";
import { JobReportDetail } from "@/components/job-report-detail";
import { PageFrame } from "@/components/page-frame";
import { RouteOverlay } from "@/components/route-overlay";
import { loadJobsWorkspace, loadMovements } from "@/lib/data";
import { formatMoney } from "@/lib/utils";

export const dynamic="force-dynamic";
export default async function ReportsPage({searchParams}:{searchParams:Promise<{trabajo?:string}>}){
  const[{jobs},movements,params]=await Promise.all([loadJobsWorkspace(),loadMovements(),searchParams]),selected=jobs.find(job=>job.id===params.trabajo);
  const totalIncome=jobs.reduce((sum,job)=>sum+job.receivedCents,0),totalExpense=jobs.reduce((sum,job)=>sum+job.spentCents,0);
  return <PageFrame title="Reportes por trabajo" description="Revisa cuánto entró y en qué se gastó el dinero de cada trabajo." action={<Link href="/api/reports/csv" className="btn-primary"><Download size={17}/>Descargar Excel/CSV</Link>}>
    <section className="mb-5 grid gap-3 sm:grid-cols-3"><div className="summary-tile money-in"><span className="text-xl font-black">+</span><span><b>{formatMoney(totalIncome)}</b><small>Todo lo recibido</small></span></div><div className="summary-tile money-out"><span className="text-xl font-black">−</span><span><b>{formatMoney(totalExpense)}</b><small>Todo lo gastado</small></span></div><div className={`summary-tile ${totalIncome-totalExpense>=0?"money-in":"money-out"}`}><span className="text-xl font-black">=</span><span><b>{formatMoney(totalIncome-totalExpense)}</b><small>Queda de lo recibido</small></span></div></section>
    <div className="card overflow-hidden"><div className="border-b border-[var(--line)] p-5"><h2 className="font-extrabold">Todos los trabajos</h2><p className="text-sm text-[var(--muted)]">Selecciona uno para ver cada ingreso y cada gasto.</p></div>
      <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-4">Trabajo</th><th>Precio</th><th>Ingresos</th><th>Gastos</th><th>Falta cobrar</th><th/></tr></thead><tbody>{jobs.map(job=><tr className="border-t border-[var(--line)]" key={job.id}><td className="p-4"><b>{job.name}</b><small className="block text-[var(--muted)]">{job.clientName}</small></td><td>{formatMoney(job.agreedCents)}</td><td className="money-in font-bold">{formatMoney(job.receivedCents)}</td><td className="money-out font-bold">{formatMoney(job.spentCents)}</td><td className="money-pending font-bold">{formatMoney(Math.max(job.agreedCents-job.receivedCents,0))}</td><td className="p-3 text-right"><Link href={`/reportes?trabajo=${job.id}`} scroll={false} className="btn-secondary"><span>Ver desglose</span><ChevronRight size={16}/></Link></td></tr>)}</tbody></table></div>
      <div className="grid gap-3 p-3 md:hidden">{jobs.map(job=><article className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-4" key={job.id}><b className="block text-base">{job.name}</b><small className="text-[var(--muted)]">{job.clientName}</small><div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3"><ReportValue label="Precio" value={formatMoney(job.agreedCents)}/><ReportValue tone="in" label="Ya pagaron" value={formatMoney(job.receivedCents)}/><ReportValue tone="out" label="Gastos" value={formatMoney(job.spentCents)}/><ReportValue tone="pending" label="Falta cobrar" value={formatMoney(Math.max(job.agreedCents-job.receivedCents,0))}/></div><Link href={`/reportes?trabajo=${job.id}`} scroll={false} aria-label="Ver desglose" className="btn-secondary mt-4 w-full"><span>Ver ingresos y gastos</span><ChevronRight size={16}/></Link></article>)}{!jobs.length&&<p className="p-6 text-center text-sm text-[var(--muted)]">Todavía no hay trabajos para mostrar.</p>}</div>
    </div>
    {selected&&<RouteOverlay title={`Reporte · ${selected.name}`} description={`${selected.code} · ${selected.clientName}`} closeHref="/reportes"><JobReportDetail job={selected} movements={movements.filter(item=>item.jobId===selected.id)}/></RouteOverlay>}
  </PageFrame>;
}

function ReportValue({label,value,tone}:{label:string;value:string;tone?:"in"|"out"|"pending"}){
  return <span><small className="label block">{label}</small><b className={`mt-1 block ${tone?`money-${tone}`:""}`}>{value}</b></span>;
}
