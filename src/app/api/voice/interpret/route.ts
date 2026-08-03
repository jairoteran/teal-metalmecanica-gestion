import { NextResponse } from "next/server";
import { GroqFinancialInterpreter, GroqSpeechToTextProvider } from "@/lib/ai/groq";
import { getCurrentUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { normalizeAudioMimeType } from "@/lib/audio";

const attempts = new Map<string, number[]>();

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "No autorizado", requestId }, { status: 401 });
    const now = Date.now();
    const recent = (attempts.get(user.id) ?? []).filter((time) => now - time < 60_000);
    const limit = Number(process.env.AI_RATE_LIMIT_PER_MINUTE ?? 5);
    if (recent.length >= limit) return NextResponse.json({ error: "Espera un momento antes de volver a intentar.", requestId }, { status: 429 });
    const form = await request.formData();
    const audio = form.get("audio");
    const selectedJobId = String(form.get("selectedJobId") || "") || null;
    const fileName=audio instanceof File?audio.name:"",normalizedType=audio instanceof Blob?normalizeAudioMimeType(audio.type,fileName):null;
    if (!(audio instanceof Blob) || !normalizedType || audio.size===0 || audio.size > 25 * 1024 * 1024) {
      return NextResponse.json({ error: "No reconocimos el audio. Usa una grabación WebM, WAV, MP3, M4A, AAC u OGG de menos de 25 MB.", requestId }, { status: 400 });
    }
    attempts.set(user.id, [...recent, now]);
    const baseType=audio.type.toLocaleLowerCase("en").split(";",1)[0],providerAudio=baseType===normalizedType?audio:new Blob([audio],{type:normalizedType});
    const transcription = await new GroqSpeechToTextProvider().transcribe(providerAudio, { language: "es", model: "whisper-large-v3" });
    const result = await new GroqFinancialInterpreter().interpret({
      transcript: transcription.text, selectedJobId, today: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date()),
    });
    const supabase=await createServerSupabaseClient();
    if(!supabase)return NextResponse.json({ ...result, requestId });
    const {data:registration,error:registrationError}=await supabase.from("voice_registrations").insert({user_id:user.id,selected_job_id:result.selectedJobId,status:result.requiresClarification?"needs_clarification":"ready",audio_mime_type:normalizedType,audio_size_bytes:audio.size,provider_request_id:transcription.providerRequestId,keep_audio:false}).select("id").single();
    if(registrationError)throw new Error("VOICE_DRAFT_STORAGE_FAILED");
    const {data:interpretation,error:interpretationError}=await supabase.from("voice_interpretations").insert({registration_id:registration.id,transcript:result.transcript,raw_interpretation:result,confidence:result.confidence,requires_clarification:result.requiresClarification,clarification_questions:result.clarificationQuestions}).select("id").single();
    if(interpretationError)throw new Error("VOICE_DRAFT_STORAGE_FAILED");
    const {data:categories}=await supabase.from("expense_categories").select("id,name");
    const pending=result.movements.map(movement=>({interpretation_id:interpretation.id,job_id:result.selectedJobId,movement_type:movement.type,category_id:movement.category?categories?.find(item=>item.name.toLocaleLowerCase("es")==movement.category?.toLocaleLowerCase("es"))?.id:null,description:movement.description,amount_cents:movement.amountCents,quantity:movement.quantity,unit:movement.unit,payment_method:movement.paymentMethod,transaction_date:movement.transactionDate,confidence:movement.confidence,created_by:user.id}));
    const {error:pendingError}=await supabase.from("pending_movements").insert(pending);if(pendingError)throw new Error("VOICE_DRAFT_STORAGE_FAILED");
    return NextResponse.json({ ...result, registrationId:registration.id, interpretationId:interpretation.id, requestId });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN";
    console.error("[voice/interpret]", { requestId, code });
    const configuration = code.endsWith("NOT_CONFIGURED");
    const balance = code.includes("_402");
    return NextResponse.json({
      error: configuration
        ? "El servicio de voz aún no está configurado. Puedes registrar el movimiento manualmente."
        : balance
          ? "El proveedor de inteligencia artificial no tiene saldo disponible. El audio sigue en tu dispositivo."
          : "No pudimos procesar el audio. El borrador sigue en tu dispositivo; inténtalo de nuevo.",
      requestId,
    }, { status: configuration ? 503 : balance ? 402 : 502 });
  }
}
