import { AccountsManager } from "@/components/accounts-manager";
import { PageFrame } from "@/components/page-frame";
import { loadBusinessAccounts, loadJobsWorkspace } from "@/lib/data";

export const dynamic="force-dynamic";
export default async function AccountsPage(){const[{jobs},{payables,receivables}]=await Promise.all([loadJobsWorkspace(),loadBusinessAccounts()]);return <PageFrame title="Cuentas y vencimientos" description="Controla lo que deben los clientes y lo que TEAL debe pagar a proveedores."><AccountsManager jobs={jobs.map(({id,name,clientName})=>({id,name,clientName}))} payables={payables} receivables={receivables}/></PageFrame>}
