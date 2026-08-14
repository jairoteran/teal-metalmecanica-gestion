import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";

export async function GET(){
  const supabase=await createServerSupabaseClient();
  if(!supabase)return NextResponse.json({connected:false},{status:503,headers:{"Cache-Control":"no-store"}});
  try{
    const{error}=await supabase.from("profiles").select("id").limit(1);
    if(error)return NextResponse.json({connected:false},{status:503,headers:{"Cache-Control":"no-store"}});
    return NextResponse.json({connected:true},{headers:{"Cache-Control":"no-store"}});
  }catch{return NextResponse.json({connected:false},{status:503,headers:{"Cache-Control":"no-store"}})}
}
