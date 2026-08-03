import { PageFrame } from "@/components/page-frame";
import { MovementForm } from "@/components/movement-form";
import { loadJobsWorkspace } from "@/lib/data";
export const dynamic="force-dynamic";
export default async function NewMovementPage(){const{jobs}=await loadJobsWorkspace();return <PageFrame title="Registrar movimiento" description="Selecciona primero el trabajo; la fecha y sus comprobantes conservarán esa asociación."><MovementForm jobs={jobs.map(job=>({id:job.id,name:job.name,clientName:job.clientName,code:job.code}))}/></PageFrame>}
