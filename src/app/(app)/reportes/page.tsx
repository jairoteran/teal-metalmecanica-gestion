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
    <section className="mb-5 grid gap-3 sm:grid-cols-3"><div className="summary-tile"><span className="text-xl font-black">+</span><span><b>{formatMoney(totalIncome)}</b><small>Todo lo recibido</small></span></div><div className="summary-tile"><span className="text-xl font-black">−</span><span><b>{formatMoney(totalExpense)}</b><small>Todo lo gastado</small></span></div><div className="summary-tile"><span className="text-xl font-black">=</span><span><b>{formatMoney(totalIncome-totalExpense)}</b><small>Queda de lo recibido</small></span></div></section>
    <div className="card overflow-hidden"><div className="border-b border-[var(--line)] p-5"><h2 className="font-extrabold">Todos los trabajos</h2><p className="text-sm text-[var(--muted)]">Selecciona uno para ver cada ingreso y cada gasto.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-4">Trabajo</th><th>Precio</th><th>Ingresos</th><th>Gastos</th><th>Falta cobrar</th><th/></tr></thead><tbody>{jobs.map(job=><tr className="border-t border-[var(--line)]" key={job.id}><td className="p-4"><b>{job.name}</b><small className="block text-[var(--muted)]">{job.clientName}</small></td><td>{formatMoney(job.agreedCents)}</td><td className="font-bold">{formatMoney(job.receivedCents)}</td><td>{formatMoney(job.spentCents)}</td><td>{formatMoney(Math.max(job.agreedCents-job.receivedCents,0))}</td><td className="p-3 text-right"><Link href={`/reportes?trabajo=${job.id}`} scroll={false} className="btn-secondary"><span>Ver desglose</span><ChevronRight size={16}/></Link></td></tr>)}</tbody></table></div></div>
    {selected&&<RouteOverlay title={`Reporte · ${selected.name}`} description={`${selected.code} · ${selected.clientName}`} closeHref="/reportes"><JobReportDetail job={selected} movements={movements.filter(item=>item.jobId===selected.id)}/></RouteOverlay>}
  </PageFrame>;
}
