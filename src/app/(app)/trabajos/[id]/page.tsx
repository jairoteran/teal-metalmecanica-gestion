import { notFound } from "next/navigation";
import { JobDetailContent } from "@/components/job-detail-content";
import { JobCompletionButton } from "@/components/job-completion-button";
import { JobDeleteButton } from "@/components/job-delete-button";
import { JobClientPdfButton } from "@/components/job-client-pdf-button";
import { PageFrame } from "@/components/page-frame";
import { StatusBadge } from "@/components/status-badge";
import { loadJobBudgetItems, loadJobExtras, loadJobLabor, loadJobsWorkspace, loadMovements } from "@/lib/data";

export const dynamic="force-dynamic";
export default async function JobDetail({params}:{params:Promise<{id:string}>}){
  const{id}=await params,[workspace,movements,budgetItems,extras,labor]=await Promise.all([loadJobsWorkspace(),loadMovements(),loadJobBudgetItems(id),loadJobExtras(id),loadJobLabor(id)]);
  const job=workspace.jobs.find(item=>item.id===id);if(!job)notFound();const client=workspace.clients.find(item=>item.id===job.clientId);if(!client)notFound();
  const activity=movements.filter(movement=>movement.jobId===job.id),balance=Math.max(job.agreedCents-job.receivedCents,0);
  return <PageFrame title={job.name} description={`${job.code} · ${job.clientName}`} action={<div className="flex flex-wrap items-center gap-2"><StatusBadge tone={job.status==="Terminado"?"gray":"green"}>{job.status}</StatusBadge><JobClientPdfButton job={job} client={client} movements={activity} extras={extras}/>{job.status!=="Terminado"&&<JobCompletionButton jobId={job.id} balanceCents={balance}/>}<JobDeleteButton jobId={job.id} jobName={job.name}/></div>}><JobDetailContent job={job} client={client} activity={activity} budgetItems={budgetItems} extras={extras} labor={labor}/></PageFrame>;
}
