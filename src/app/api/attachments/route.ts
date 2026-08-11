import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { isE2EFixtureMode } from "@/lib/runtime";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const allowedTypes=new Set(["image/jpeg","image/png","image/webp","application/pdf"]);
const metadataSchema=z.object({transactionId:z.string().uuid(),transactionType:z.enum(["income","expense"])});
const safeName=(name:string)=>name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g,"-").replace(/-+/g,"-").slice(-100);

export async function POST(request:Request){
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"No autorizado"},{status:401});
  const form=await request.formData(),file=form.get("file");
  const metadata=metadataSchema.safeParse({transactionId:form.get("transactionId"),transactionType:form.get("transactionType")});
  if(!metadata.success)return NextResponse.json({error:"Movimiento inválido"},{status:400});
  if(!(file instanceof File)||!allowedTypes.has(file.type)||file.size>10*1024*1024)return NextResponse.json({error:"Usa JPG, PNG, WebP o PDF de máximo 10 MB."},{status:400});
  const supabase=await createServerSupabaseClient();
  if(!supabase)return isE2EFixtureMode?NextResponse.json({ok:true}):NextResponse.json({error:"El almacenamiento no está configurado."},{status:503});
  const table=metadata.data.transactionType==="income"?"income_transactions":"expense_transactions";
  const {data:transaction}=await supabase.from(table).select("id,job_id").eq("id",metadata.data.transactionId).single();
  if(!transaction)return NextResponse.json({error:"No tienes acceso a este movimiento."},{status:404});
  const fileName=safeName(file.name||`comprobante-${Date.now()}.jpg`);
  const path=`${user.id}/${transaction.job_id}/${metadata.data.transactionType}/${metadata.data.transactionId}/${crypto.randomUUID()}-${fileName}`;
  const {error:uploadError}=await supabase.storage.from("private-documents").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError)return NextResponse.json({error:"No se pudo subir el comprobante."},{status:500});
  const association=metadata.data.transactionType==="income"?{income_id:transaction.id}:{expense_id:transaction.id};
  const {data:attachment,error}=await supabase.from("attachments").insert({storage_path:path,file_name:fileName,mime_type:file.type,size_bytes:file.size,job_id:transaction.job_id,uploaded_by:user.id,...association}).select("id,file_name,mime_type,created_at").single();
  if(error){await supabase.storage.from("private-documents").remove([path]);return NextResponse.json({error:"No se pudo asociar el comprobante."},{status:500})}
  return NextResponse.json({ok:true,attachment});
}

export async function GET(request:Request){
  const user=await getCurrentUser();
  if(!user)return NextResponse.json({error:"No autorizado"},{status:401});
  const id=new URL(request.url).searchParams.get("id"),supabase=await createServerSupabaseClient();
  if(!id)return NextResponse.json({error:"Archivo inválido"},{status:400});
  if(!supabase)return isE2EFixtureMode?NextResponse.json({url:"/test-receipt.svg",expiresIn:60},{headers:{"Cache-Control":"no-store"}}):NextResponse.json({error:"El almacenamiento no está configurado."},{status:503});
  const {data:attachment}=await supabase.from("attachments").select("storage_path").eq("id",id).single();
  if(!attachment)return NextResponse.json({error:"No encontrado"},{status:404});
  const {data,error}=await supabase.storage.from("private-documents").createSignedUrl(attachment.storage_path,60);
  if(error)return NextResponse.json({error:"No se pudo abrir"},{status:500});
  return NextResponse.json({url:data.signedUrl,expiresIn:60},{headers:{"Cache-Control":"no-store"}});
}
