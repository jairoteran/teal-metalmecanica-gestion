import { ArrowDownLeft, ArrowUpRight, House, WalletCards } from "lucide-react";
import { HouseholdManager } from "@/components/household-manager";
import { PageFrame } from "@/components/page-frame";
import { requireUser } from "@/lib/auth";
import { loadHouseholdTransactions } from "@/lib/data";
import { formatMoney, todayEcuador } from "@/lib/utils";

export const dynamic="force-dynamic";
export default async function HouseholdPage(){
  const[user,transactions]=await Promise.all([requireUser(),loadHouseholdTransactions()]),month=todayEcuador().slice(0,7),current=transactions.filter(item=>item.date.startsWith(month));
  const income=current.filter(item=>item.type==="income").reduce((sum,item)=>sum+item.amountCents,0),expenses=current.filter(item=>item.type==="expense").reduce((sum,item)=>sum+item.amountCents,0),balance=income-expenses;
  const groups=new Map<string,number>();for(const item of current)if(item.type==="expense")groups.set(item.category,(groups.get(item.category)??0)+item.amountCents);
  const categories=[...groups.entries()].sort((a,b)=>b[1]-a[1]),largest=Math.max(...categories.map(([,value])=>value),1);
  return <PageFrame title="Cuentas de la casa" description="Luz, agua, comida y demás gastos familiares, separados completamente del taller." action={<HouseholdManager transactions={[]} canDelete={false}/>}>
    <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[#06141B] p-4"><House className="shrink-0 text-[var(--brand)]"/><span><b className="block">Esta es un área independiente</b><p className="mt-1 text-sm text-[var(--muted)]">Nada de lo registrado aquí aparecerá en trabajos, anticipos, proformas o reportes de TEAL.</p></span></div>
    <section className="grid gap-4 sm:grid-cols-3"><Summary label="Entró a la casa este mes" value={income} icon={<ArrowDownLeft/>}/><Summary label="Se gastó este mes" value={expenses} icon={<ArrowUpRight/>}/><Summary label="Queda este mes" value={balance} icon={<WalletCards/>}/></section>
    <section className="card mt-5 p-5 sm:p-6"><h2 className="text-lg font-extrabold">Gastos del mes por tipo</h2><p className="text-sm text-[var(--muted)]">Así puedes ver fácilmente en qué se usa más dinero.</p>{categories.length?<div className="mt-6 grid gap-x-8 gap-y-5 lg:grid-cols-2">{categories.map(([name,value])=><div key={name}><div className="mb-2 flex justify-between gap-3 text-sm"><b>{name}</b><strong>{formatMoney(value)}</strong></div><div className="h-4 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className="h-full rounded-full bg-[#9BA8AB]" style={{width:`${Math.max(4,Math.round(value/largest*100))}%`}}/></div><small className="mt-1 block text-[var(--muted)]">{expenses?Math.round(value/expenses*100):0}% de los gastos de la casa</small></div>)}</div>:<p className="mt-5 rounded-xl bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--muted)]">Cuando registres gastos aparecerán aquí separados por categoría.</p>}</section>
    <HouseholdManager transactions={transactions} canDelete={user.role==="admin"} showButton={false}/>
  </PageFrame>;
}

function Summary({label,value,icon}:{label:string;value:number;icon:React.ReactNode}){return <article className="card p-5"><div className="flex items-start justify-between gap-3"><span><small className="label block">{label}</small><b className="mt-2 block text-2xl">{formatMoney(value)}</b></span><span className="grid size-11 place-items-center rounded-xl bg-[var(--surface-muted)] text-[var(--brand)]">{icon}</span></div></article>}
