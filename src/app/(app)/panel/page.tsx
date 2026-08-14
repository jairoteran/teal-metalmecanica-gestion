import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, CircleDollarSign, HandCoins, WalletCards } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { FinancialInsights } from "@/components/financial-insights";
import { StatusBadge } from "@/components/status-badge";
import { loadJobsWorkspace, loadMovements } from "@/lib/data";
import { formatDateOnly, formatMoney } from "@/lib/utils";

export const dynamic="force-dynamic";

export default async function DashboardPage(){
  const[{jobs},movements]=await Promise.all([loadJobsWorkspace(),loadMovements()]);
  const activeJobs=jobs.filter(job=>job.status==="En curso");
  const received=jobs.reduce((sum,job)=>sum+job.receivedCents,0);
  const spent=jobs.reduce((sum,job)=>sum+job.spentCents,0);
  const available=received-spent;
  const pending=jobs.reduce((sum,job)=>sum+Math.max(job.agreedCents-job.receivedCents,0),0);
  const moneyMax=Math.max(received,spent,Math.max(available,0),1);
  const moneyBars=[
    {label:"Dinero recibido",value:received,note:"Anticipos y pagos",color:"#63D39B",tone:"money-in",Icon:ArrowDownLeft},
    {label:"Dinero gastado",value:spent,note:"Materiales, mano de obra y otros",color:"#FF8F8F",tone:"money-out",Icon:ArrowUpRight},
    {label:"Dinero disponible",value:available,note:"Lo recibido menos lo gastado",color:available>=0?"#63D39B":"#FF8F8F",tone:available>=0?"money-in":"money-out",Icon:WalletCards},
  ];
  const expenseGroups=new Map<string,number>();
  for(const movement of movements)if(movement.type==="expense"&&movement.status==="confirmed")expenseGroups.set(movement.movementLabel,(expenseGroups.get(movement.movementLabel)??0)+movement.amountCents);
  const expenses=[...expenseGroups.entries()].sort((a,b)=>b[1]-a[1]);
  const largestExpense=Math.max(...expenses.map(([,value])=>value),1);
  const recent=movements.slice(0,6);

  return <PageFrame title="Bienvenida, Margarita" description="Mira rápidamente cuánto dinero entró, cuánto salió y cómo va cada trabajo.">
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard tone="money-in" label="Dinero recibido" value={formatMoney(received)} note="Anticipos y pagos confirmados" icon={<HandCoins size={20}/>}/>
      <SummaryCard tone="money-out" label="Dinero gastado" value={formatMoney(spent)} note="Gastos realmente pagados" icon={<ArrowUpRight size={20}/>}/>
      <SummaryCard tone={available>=0?"money-in":"money-out"} label="Dinero disponible" value={formatMoney(available)} note={available>=0?"Queda después de pagar los gastos":"Se gastó más de lo recibido"} icon={<WalletCards size={20}/>}/>
      <SummaryCard tone="money-pending" label="Falta cobrar" value={formatMoney(pending)} note={`${activeJobs.length} trabajo${activeJobs.length===1?" activo":"s activos"}`} icon={<CircleDollarSign size={20}/>}/>
    </section>

    <FinancialInsights/>

    <section className="mt-5 grid gap-5 xl:grid-cols-[1.08fr_.92fr]">
      <article className="card p-5 sm:p-6">
        <div><h2 className="text-lg font-extrabold">Así está el dinero</h2><p className="text-sm text-[var(--muted)]">Compara lo que ha entrado con lo que se ha usado.</p></div>
        <div className="mt-6 grid h-64 grid-cols-3 items-end gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-muted)] p-4 sm:gap-6 sm:p-6">
          {moneyBars.map(({label,value,note,color,tone,Icon})=>{const height=Math.max(value>0?12:3,Math.round(Math.max(value,0)/moneyMax*100));return <div className="flex h-full min-w-0 flex-col justify-end text-center" key={label}><b className={`mb-2 block text-xs sm:text-base ${tone}`}>{formatMoney(value)}</b><div className="mx-auto w-full max-w-24 rounded-t-xl transition-all" style={{height:`${height}%`,backgroundColor:color}} aria-label={`${label}: ${formatMoney(value)}`}/><span className="mt-3 flex items-center justify-center gap-1 text-[11px] font-extrabold sm:text-sm"><Icon className="hidden sm:block" size={15}/>{label}</span><small className="mt-1 hidden text-[var(--muted)] sm:block">{note}</small></div>})}
        </div>
        <p className="mt-4 rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{available>=0?<>Después de todos los gastos, quedan <b>{formatMoney(available)}</b> del dinero recibido.</>:<>Los gastos superan lo recibido por <b>{formatMoney(Math.abs(available))}</b>.</>}</p>
      </article>

      <article className="card p-5 sm:p-6">
        <h2 className="text-lg font-extrabold">¿En qué se está gastando?</h2><p className="text-sm text-[var(--muted)]">Gastos confirmados, separados por tipo.</p>
        {expenses.length?<div className="mt-6 space-y-5">{expenses.map(([name,value])=><div key={name}><div className="mb-2 flex items-end justify-between gap-3"><span className="text-sm font-bold">{name}</span><b>{formatMoney(value)}</b></div><div className="h-4 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className="h-full rounded-full bg-[#9BA8AB]" style={{width:`${Math.max(4,Math.round(value/largestExpense*100))}%`}} aria-label={`${name}: ${formatMoney(value)}`}/></div><small className="mt-1 block text-[var(--muted)]">{spent?Math.round(value/spent*100):0}% de todos los gastos</small></div>)}</div>:<div className="mt-6 rounded-xl bg-[var(--surface-muted)] p-8 text-center text-sm text-[var(--muted)]">Todavía no hay gastos registrados.</div>}
      </article>
    </section>

    <section className="card mt-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="text-lg font-extrabold">Cómo va cada trabajo</h2><p className="text-sm text-[var(--muted)]">Revisa cobros y gastos trabajo por trabajo.</p></div><Link href="/trabajos" className="btn-secondary">Ver todos<ChevronRight size={16}/></Link></div>
      <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[880px] text-left text-sm"><thead className="border-y border-[var(--line)] bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-4 pl-5">Trabajo</th><th>Estado</th><th className="min-w-44">Cuánto han pagado</th><th className="min-w-44">Cuánto se ha gastado</th><th>Falta cobrar</th><th/></tr></thead><tbody>{jobs.slice(0,6).map(job=>{const paid=Math.min(100,Math.round(job.receivedCents/Math.max(job.agreedCents,1)*100)),expenseBase=Math.max(job.budgetCents??job.agreedCents,1),used=Math.min(100,Math.round(job.spentCents/expenseBase*100));return <tr className="border-b border-[var(--line)] last:border-0" key={job.id}><td className="p-4 pl-5"><b>{job.name}</b><small className="block text-[var(--muted)]">{job.clientName}</small></td><td><StatusBadge tone={job.status==="Terminado"?"gray":"green"}>{job.status}</StatusBadge></td><td className="pr-5"><div className="money-in flex justify-between text-xs"><span>{formatMoney(job.receivedCents)}</span><b>{paid}%</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className="h-full rounded-full bg-[var(--money-in)]" style={{width:`${paid}%`}}/></div></td><td className="pr-5"><div className="money-out flex justify-between text-xs"><span>{formatMoney(job.spentCents)}</span><b>{used}%</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className="h-full rounded-full bg-[var(--money-out)]" style={{width:`${used}%`}}/></div></td><td className="money-pending font-extrabold">{formatMoney(Math.max(job.agreedCents-job.receivedCents,0))}</td><td className="p-3"><Link href={`/trabajos?trabajo=${job.id}`} aria-label={`Abrir ${job.name}`} className="grid size-10 place-items-center rounded-xl hover:bg-[var(--surface-muted)]"><ChevronRight size={18}/></Link></td></tr>})}</tbody></table></div>
      <div className="grid gap-3 border-t border-[var(--line)] p-3 md:hidden">{jobs.slice(0,6).map(job=>{const paid=Math.min(100,Math.round(job.receivedCents/Math.max(job.agreedCents,1)*100)),expenseBase=Math.max(job.budgetCents??job.agreedCents,1),used=Math.min(100,Math.round(job.spentCents/expenseBase*100));return <Link href={`/trabajos?trabajo=${job.id}`} className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-4" key={job.id}><div className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block truncate">{job.name}</b><small className="block truncate text-[var(--muted)]">{job.clientName}</small></span><StatusBadge tone={job.status==="Terminado"?"gray":"green"}>{job.status}</StatusBadge></div><div className="mt-4 space-y-3"><MobileProgress label="Ya pagaron" value={job.receivedCents} percent={paid} color="#63D39B" tone="money-in"/><MobileProgress label="Se ha gastado" value={job.spentCents} percent={used} color="#FF8F8F" tone="money-out"/></div><div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3"><small className="label">Falta cobrar</small><span className="money-pending flex items-center gap-1 font-extrabold">{formatMoney(Math.max(job.agreedCents-job.receivedCents,0))}<ChevronRight size={17}/></span></div></Link>})}</div>
      {!jobs.length&&<p className="p-8 text-center text-sm text-[var(--muted)]">Crea el primer trabajo para comenzar a ver el resumen.</p>}
    </section>

    <section className="card mt-5 overflow-hidden">
      <div className="p-5"><h2 className="text-lg font-extrabold">Últimos movimientos</h2><p className="text-sm text-[var(--muted)]">Los anticipos, pagos y gastos más recientes.</p></div>
      {recent.length?<><div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-y border-[var(--line)] bg-[var(--surface-muted)] text-xs text-[var(--muted)]"><tr><th className="p-3 pl-5">Entró o salió</th><th>Descripción</th><th>Trabajo</th><th>Fecha</th><th className="pr-5 text-right">Valor</th></tr></thead><tbody>{recent.map(movement=><tr className="border-b border-[var(--line)] last:border-0" key={`${movement.type}-${movement.id}`}><td className="p-4 pl-5"><span className="inline-flex items-center gap-2 font-extrabold">{movement.type==="income"?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>} {movement.type==="income"?"Entró":"Salió"}</span></td><td><b>{movement.description}</b><small className="block text-[var(--muted)]">{movement.movementLabel}</small></td><td>{movement.jobName}<small className="block text-[var(--muted)]">{movement.clientName}</small></td><td>{formatDateOnly(movement.date)}</td><td className="pr-5 text-right text-base font-extrabold">{movement.type==="income"?"+":"−"}{formatMoney(movement.amountCents)}</td></tr>)}</tbody></table></div><div className="grid gap-3 border-t border-[var(--line)] p-3 md:hidden">{recent.map(movement=><article className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] p-4" key={`${movement.type}-${movement.id}`}><div className="flex items-start justify-between gap-3"><span className="inline-flex items-center gap-2 font-extrabold">{movement.type==="income"?<ArrowDownLeft size={17}/>:<ArrowUpRight size={17}/>} {movement.type==="income"?"Entró":"Salió"}</span><b className="text-lg">{movement.type==="income"?"+":"−"}{formatMoney(movement.amountCents)}</b></div><b className="mt-3 block">{movement.description}</b><small className="text-[var(--muted)]">{movement.movementLabel}</small><div className="mt-3 flex justify-between gap-3 border-t border-[var(--line)] pt-3 text-xs"><span>{movement.jobName}<small className="block text-[var(--muted)]">{movement.clientName}</small></span><b className="shrink-0">{formatDateOnly(movement.date)}</b></div></article>)}</div></>:<p className="border-t border-[var(--line)] p-8 text-center text-sm text-[var(--muted)]">Todavía no hay movimientos registrados.</p>}
    </section>
  </PageFrame>;
}

function SummaryCard({label,value,note,icon,tone}:{label:string;value:string;note:string;icon:React.ReactNode;tone:string}){
  return <article className="card p-5"><div className="flex items-start justify-between gap-3"><span><small className="label block">{label}</small><strong className={`mt-2 block text-2xl font-extrabold ${tone}`}>{value}</strong></span><span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--surface-muted)] ${tone}`}>{icon}</span></div><p className="mt-3 text-xs text-[var(--muted)]">{note}</p></article>;
}

function MobileProgress({label,value,percent,color,tone}:{label:string;value:number;percent:number;color:string;tone:string}){
  return <div><div className={`flex justify-between gap-3 text-xs ${tone}`}><span>{label}</span><b>{formatMoney(value)} · {percent}%</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--paper)]"><div className="h-full rounded-full" style={{width:`${percent}%`,backgroundColor:color}}/></div></div>;
}
