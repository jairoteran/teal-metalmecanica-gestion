import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { receiptReadingSchema } from "@/domain/receipt";

const allowed=new Set(["image/jpeg","image/png","image/webp"]);
const prompt=`Lee el comprobante financiero de la imagen. Devuelve únicamente JSON con este esquema:
{"documentType":"invoice|transfer|deposit|check|receipt|other","issuer":null,"date":null,"amountCents":null,"reference":null,"description":null,"confidence":0}
amountCents debe ser un entero en centavos. date debe ser YYYY-MM-DD. No inventes campos ilegibles: usa null. description debe ser breve y útil para contabilidad.`;

export async function POST(request:Request){
  const requestId=crypto.randomUUID();
  try{
    const user=await getCurrentUser();if(!user)return NextResponse.json({error:"No autorizado",requestId},{status:401});
    const form=await request.formData(),file=form.get("receipt");
    if(!(file instanceof File)||!allowed.has(file.type)||file.size===0||file.size>10*1024*1024)return NextResponse.json({error:"Selecciona una imagen JPG, PNG o WebP de menos de 10 MB.",requestId},{status:400});
    const key=process.env.GROQ_API_KEY;if(!key)return NextResponse.json({error:"El lector automático aún no está configurado.",requestId},{status:503});
    const base64=Buffer.from(await file.arrayBuffer()).toString("base64"),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30_000);
    try{
      const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",signal:controller.signal,headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.GROQ_VISION_MODEL??"qwen/qwen3.6-27b",response_format:{type:"json_object"},reasoning_effort:"none",temperature:0,messages:[{role:"system",content:prompt},{role:"user",content:[{type:"text",text:`Fecha actual en Ecuador: ${new Intl.DateTimeFormat("en-CA",{timeZone:"America/Guayaquil"}).format(new Date())}`},{type:"image_url",image_url:{url:`data:${file.type};base64,${base64}`}}]}]})});
      if(!response.ok)throw new Error(`GROQ_VISION_${response.status}`);
      const body=await response.json() as {choices?:Array<{message?:{content?:string}}>},content=body.choices?.[0]?.message?.content;if(!content)throw new Error("GROQ_VISION_EMPTY");
      return NextResponse.json({...receiptReadingSchema.parse(JSON.parse(content)),requestId});
    }finally{clearTimeout(timeout)}
  }catch(error){const code=error instanceof Error?error.message:"UNKNOWN";console.error("[receipts/read]",{requestId,code});return NextResponse.json({error:"No pudimos leer el comprobante. Puedes completar los datos manualmente.",requestId},{status:502})}
}
