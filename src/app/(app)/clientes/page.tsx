import { PageFrame } from "@/components/page-frame";
import { ClientsManager } from "@/components/clients-manager";
import { requireUser } from "@/lib/auth";
import { loadJobsWorkspace } from "@/lib/data";

export const dynamic="force-dynamic";

export default async function ClientsPage(){
  const[user,{clients}]=await Promise.all([requireUser(),loadJobsWorkspace()]);
  return <PageFrame title="Clientes" description="Crea, consulta y modifica clientes sin perder el historial de sus trabajos."><ClientsManager clients={clients} canManage={user.role==="admin"}/></PageFrame>;
}
