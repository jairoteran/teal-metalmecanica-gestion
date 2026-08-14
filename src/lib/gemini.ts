type GeminiImage={mimeType:string;data:string};

export async function generateGeminiJson({systemPrompt,userText,images=[],temperature=.1,maxOutputTokens=1200,responseJsonSchema,signal}:{systemPrompt:string;userText:string;images?:GeminiImage[];temperature?:number;maxOutputTokens?:number;responseJsonSchema?:Record<string,unknown>;signal?:AbortSignal}){
  const key=process.env.GEMINI_API_KEY;
  if(!key)throw new Error("GEMINI_NOT_CONFIGURED");
  const parts:Array<Record<string,unknown>>=[{text:userText},...images.map(image=>({inlineData:{mimeType:image.mimeType,data:image.data}}))];
  const requestBody=JSON.stringify({systemInstruction:{parts:[{text:systemPrompt}]},contents:[{role:"user",parts}],generationConfig:{responseMimeType:"application/json",responseJsonSchema,temperature,maxOutputTokens,thinkingConfig:{thinkingLevel:"minimal"}}});
  let lastError="GEMINI_REQUEST_FAILED";
  for(const model of["gemini-3.6-flash","gemini-3.5-flash"]){
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:"POST",signal,headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:requestBody});
    if(!response.ok){const body=await response.json().catch(()=>null) as{error?:{status?:string}}|null;lastError=`GEMINI_${response.status}_${body?.error?.status??"REQUEST_FAILED"}`;if(response.status===503||response.status===404)continue;throw new Error(lastError)}
    const body=await response.json() as{candidates?:Array<{finishReason?:string;content?:{parts?:Array<{text?:string}>}}>};
    const content=body.candidates?.[0]?.content?.parts?.map(part=>part.text??"").join("").trim();
    if(!content){lastError=`GEMINI_EMPTY_${body.candidates?.[0]?.finishReason??"UNKNOWN"}`;continue}
    try{return JSON.parse(content) as unknown}catch{lastError=`GEMINI_INVALID_JSON_${body.candidates?.[0]?.finishReason??"UNKNOWN"}`}
  }
  throw new Error(lastError);
}
