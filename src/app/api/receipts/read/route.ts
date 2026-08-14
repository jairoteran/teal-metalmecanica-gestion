import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { receiptReadingSchema } from "@/domain/receipt";
import { generateGeminiJson } from "@/lib/gemini";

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
    if(!process.env.GEMINI_API_KEY&&!process.env.GROQ_API_KEY)return NextResponse.json({error:"El lector automático aún no está configurado.",requestId},{status:503});
    const base64=Buffer.from(await file.arrayBuffer()).toString("base64"),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30_000);
    try{
      const reading=receiptReadingSchema.parse(await generateGeminiJson({systemPrompt:prompt,userText:`Fecha actual en Ecuador: ${new Intl.DateTimeFormat("en-CA",{timeZone:"America/Guayaquil"}).format(new Date())}`,images:[{mimeType:file.type,data:base64}],temperature:0,maxOutputTokens:700,signal:controller.signal}));
      return NextResponse.json({...reading,requestId});
    }finally{clearTimeout(timeout)}
  }catch(error){const code=error instanceof Error?error.message:"UNKNOWN";console.error("[receipts/read]",{requestId,code});return NextResponse.json({error:"No pudimos leer el comprobante. Puedes completar los datos manualmente.",requestId},{status:502})}
}
