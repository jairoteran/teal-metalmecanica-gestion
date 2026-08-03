import { PageFrame } from "@/components/page-frame";
import { QuotesManager } from "@/components/quotes-manager";
import { loadBusinessAccounts, loadJobsWorkspace } from "@/lib/data";

export const dynamic="force-dynamic";
export default async function QuotesPage(){const[{clients,jobs},{quotes}]=await Promise.all([loadJobsWorkspace(),loadBusinessAccounts()]);return <PageFrame title="Proformas" description="Crea propuestas con la plantilla de TEAL, revísalas e imprímelas para el cliente."><QuotesManager clients={clients.map(({id,name})=>({id,name}))} jobs={jobs.map(({id,name,clientId})=>({id,name,clientId}))} quotes={quotes}/></PageFrame>}
