"use client";
import { useEffect, useRef, useState } from "react";
import { CircleStop, Mic, RotateCcw, Send, Trash2, Upload } from "lucide-react";
import { demoJobs } from "@/lib/demo-data";
import { formatMoney } from "@/lib/utils";
import type { VoiceInterpretation } from "@/domain/voice";
import { acceptedAudioTypes, audioFileName, normalizeAudioMimeType } from "@/lib/audio";

export function VoiceRecorder({embedded=false}:{embedded?:boolean}){
  const recorder=useRef<MediaRecorder|null>(null),mediaStream=useRef<MediaStream|null>(null),chunks=useRef<Blob[]>([]);
  const [recording,setRecording]=useState(false),[audio,setAudio]=useState<Blob|null>(null),[audioName,setAudioName]=useState(""),[url,setUrl]=useState<string|null>(null);
  const [job,setJob]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[preview,setPreview]=useState<VoiceInterpretation|null>(null),[done,setDone]=useState(false);
  useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
  useEffect(()=>()=>{
    if(recorder.current&&recorder.current.state!=="inactive"){
      recorder.current.onstop=null;
      recorder.current.stop();
    }
    mediaStream.current?.getTracks().forEach(track=>track.stop());
  },[]);
  function setAudioPreview(blob:Blob,name=""){
    if(!normalizeAudioMimeType(blob.type,name)){setError("No reconocimos ese audio. Usa WebM, WAV, MP3, M4A, AAC u OGG.");return}
    if(blob.size===0||blob.size>25*1024*1024){setError("El audio está vacío o supera el máximo de 25 MB.");return}
    if(url)URL.revokeObjectURL(url);setAudio(blob);setAudioName(name);setUrl(URL.createObjectURL(blob));setError("");
  }
  async function start(){
    setError("");
    try{
      if(typeof MediaRecorder==="undefined")throw new Error("MEDIA_RECORDER_UNAVAILABLE");
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});mediaStream.current=stream;
      const preferred=["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus","audio/webm"],type=preferred.find(candidate=>MediaRecorder.isTypeSupported(candidate));
      const next=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream);chunks.current=[];
      next.ondataavailable=event=>{if(event.data.size)chunks.current.push(event.data)};
      next.onstop=()=>{const mimeType=next.mimeType||type||"audio/webm";setAudioPreview(new Blob(chunks.current,{type:mimeType}),audioFileName(mimeType));stream.getTracks().forEach(track=>track.stop());mediaStream.current=null};
      recorder.current=next;next.start();setRecording(true);
    }catch{setError("No pudimos acceder al micrófono. Revisa el permiso o selecciona un audio existente.")}
  }
  function stop(){recorder.current?.stop();setRecording(false)}
  function clear(){if(url)URL.revokeObjectURL(url);setAudio(null);setAudioName("");setUrl(null);setPreview(null);setDone(false);setError("")}
  async function send(){
    if(!audio)return;setBusy(true);setError("");const form=new FormData();form.append("audio",audio,audioFileName(audio.type,audioName));if(job)form.append("selectedJobId",job);
    try{const response=await fetch("/api/voice/interpret",{method:"POST",body:form});const data=await response.json();if(!response.ok)throw new Error(data.error);setPreview(data)}catch(reason){setError(reason instanceof Error?reason.message:"No pudimos procesar el audio.")}finally{setBusy(false)}
  }
  async function confirm(){
    if(!preview)return;setBusy(true);setError("");
    try{const response=await fetch("/api/voice/confirm",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()},body:JSON.stringify(preview)});const data=await response.json();if(!response.ok)throw new Error(data.error);setDone(true)}catch(reason){setError(reason instanceof Error?reason.message:"No se pudo confirmar.")}finally{setBusy(false)}
  }
  if(done)return <div className={`${embedded?"":"card mx-auto max-w-xl"} p-8 text-center`}><span className="mx-auto grid size-16 place-items-center rounded-full bg-[#d9e2eb] text-3xl">✓</span><h2 className="mt-4 text-xl font-extrabold">Movimientos confirmados</h2><p className="mt-2 text-sm text-[#5c6877]">Ya aparecen en el trabajo y conservan el origen por voz.</p><button className="btn-secondary mt-5" onClick={clear}>Registrar otro</button></div>;
  return <div className={`${embedded?"":"mx-auto max-w-2xl"} space-y-4`}>
    {!preview&&<div className={embedded?"py-1":"card p-5 md:p-8"}>
      <label className="mb-6 block"><span className="label mb-2 block">Trabajo (opcional)</span><select className="field" value={job} onChange={event=>setJob(event.target.value)}><option value="">Lo mencionaré en el audio</option>{demoJobs.filter(item=>item.status!=="Terminado").map(item=><option value={item.id} key={item.id}>{item.name} · {item.client}</option>)}</select></label>
      <div className="text-center"><button onClick={recording?stop:start} className={`mx-auto grid size-32 place-items-center rounded-full border-8 text-white shadow-xl transition active:scale-95 ${recording?"animate-pulse border-[#ced6df] bg-[#48566b]":"border-[#d9e2eb] bg-[#334f69]"}`} aria-label={recording?"Detener grabación":"Comenzar grabación"}>{recording?<CircleStop size={43}/>:<Mic size={45}/>}</button><h2 className="mt-5 text-lg font-extrabold">{recording?"Te escuchamos…":"Registrar por voz"}</h2><p className="mx-auto mt-1 max-w-sm text-sm text-[#5c6877]">{recording?"Habla con claridad y detén la grabación al terminar.":"Puedes decir uno o varios ingresos y gastos. Máximo recomendado: 45 segundos."}</p></div>
      {!recording&&!audio&&<label className="btn-secondary mx-auto mt-5 flex w-fit cursor-pointer"><Upload size={17}/>Seleccionar audio<input className="sr-only" type="file" aria-label="Seleccionar archivo de audio" accept={acceptedAudioTypes} onChange={event=>{const file=event.target.files?.[0];if(file)setAudioPreview(file,file.name)}}/></label>}
      {url&&<div className="mt-6 rounded-xl bg-[#dfe4e9] p-4"><audio controls src={url} className="w-full"/><div className="mt-3 flex gap-2"><button className="btn-secondary flex-1" onClick={clear}><Trash2 size={17}/>Descartar</button><button className="btn-primary flex-1" disabled={busy} onClick={send}>{busy?<RotateCcw className="animate-spin" size={17}/>:<Send size={17}/>} {busy?"Procesando…":"Enviar"}</button></div></div>}
    </div>}
    {preview&&<div className={embedded?"py-1":"card p-5 md:p-7"}><div className="mb-5"><span className="label">Transcripción</span><p className="mt-2 rounded-xl bg-[#e4e7eb] p-4 text-sm">“{preview.transcript}”</p></div>{preview.requiresClarification&&<div className="mb-4 rounded-xl border border-[#bdc6d1] bg-[#e4e7eb] p-4"><b className="text-sm">Necesitamos confirmar algo</b>{preview.clarificationQuestions.map(question=><p className="mt-1 text-sm" key={question}>{question}</p>)}</div>}<h2 className="font-extrabold">Movimientos detectados ({preview.movements.length})</h2><div className="mt-3 space-y-3">{preview.movements.map((movement,index)=><div className="rounded-xl border border-[#d8dde4] p-4" key={index}><div className="flex justify-between"><b>{movement.type==="income"?"Ingreso":"Gasto"} · {movement.description}</b><b>{movement.amountCents?formatMoney(movement.amountCents):"Sin valor"}</b></div><p className="mt-1 text-xs text-[#607080]">{movement.category||"Sin categoría"} · {movement.paymentMethod||"Forma de pago no indicada"}</p>{movement.amountCents&&movement.amountCents>=100000&&<p className="mt-2 text-xs font-bold text-[#4c596d]">Valor inusualmente alto: revísalo antes de confirmar.</p>}</div>)}</div><p className="mt-4 text-xs text-[#5c6877]">Nada se guarda como movimiento financiero hasta que confirmes.</p><div className="mt-5 flex gap-2"><button className="btn-secondary flex-1" onClick={()=>setPreview(null)}><RotateCcw size={17}/>Corregir</button><button className="btn-primary flex-1" disabled={busy||preview.requiresClarification} onClick={confirm}>Confirmar</button></div></div>}
    {error&&<div role="alert" className="rounded-xl border border-[#bec8d3] bg-[#dce1e8] p-4 text-sm text-[#3f4c60]">{error}</div>}
  </div>;
}
