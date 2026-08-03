import { NextResponse } from "next/server";
import { validateInterpretation } from "@/domain/voice";
import { getCurrentUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request:Request){
  const user=await getCurrentUser(); if(!user)return NextResponse.json({error:"No autorizado"},{status:401});
  const idempotencyKey=request.headers.get("Idempotency-Key"); if(!idempotencyKey)return NextResponse.json({error:"Falta la clave de idempotencia"},{status:400});
  try{
    const interpretation=validateInterpretation(await request.json());
    if(interpretation.requiresClarification)return NextResponse.json({error:"Completa las aclaraciones antes de confirmar."},{status:422});
    const supabase=await createServerSupabaseClient();
    if(!supabase)return NextResponse.json({ok:true,demo:true,created:interpretation.movements.length});
    const {data,error}=await supabase.rpc("confirm_voice_movements",{p_interpretation:interpretation,p_idempotency_key:idempotencyKey});
    if(error){if(error.code==="23505")return NextResponse.json({ok:true,duplicate:true});throw error}
    if(interpretation.interpretationId)await supabase.from("pending_movements").update({status:"confirmed"}).eq("interpretation_id",interpretation.interpretationId).eq("created_by",user.id);
    if(interpretation.registrationId)await supabase.from("voice_registrations").update({status:"confirmed"}).eq("id",interpretation.registrationId).eq("user_id",user.id);
    return NextResponse.json({ok:true,data});
  }catch{return NextResponse.json({error:"Los datos del borrador no son válidos."},{status:400})}
}
