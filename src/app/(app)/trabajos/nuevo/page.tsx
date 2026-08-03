import { PageFrame } from "@/components/page-frame";
import { JobForm } from "@/components/job-form";
import { loadJobsWorkspace } from "@/lib/data";
export const dynamic="force-dynamic";
export default async function NewJobPage(){const{clients}=await loadJobsWorkspace();return <PageFrame title="Nuevo trabajo" description="Separa lo que cobrarás de lo que calculas gastar en materiales y servicios."><JobForm clients={clients.map(client=>({id:client.id,name:client.name}))}/></PageFrame>}
