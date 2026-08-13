import { AccountsManager } from "@/components/accounts-manager";
import { PageFrame } from "@/components/page-frame";
import { loadBusinessAccounts, loadJobsWorkspace } from "@/lib/data";

export const dynamic="force-dynamic";
export default async function AccountsPage(){const[{jobs},{payables,receivables}]=await Promise.all([loadJobsWorkspace(),loadBusinessAccounts()]);return <PageFrame title="Dinero pendiente" description="Mira cuánto deben pagar los clientes y cuánto debe pagar TEAL."><AccountsManager jobs={jobs.map(({id,name,clientName})=>({id,name,clientName}))} payables={payables} receivables={receivables}/></PageFrame>}
