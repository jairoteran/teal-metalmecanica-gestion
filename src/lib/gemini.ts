type GeminiImage={mimeType:string;data:string};

type GenerateJsonOptions={
  systemPrompt:string;
  userText:string;
  images?:GeminiImage[];
  temperature?:number;
  maxOutputTokens?:number;
  responseJsonSchema?:Record<string,unknown>;
  signal?:AbortSignal;
};

const geminiModels=["gemini-3.6-flash","gemini-3.5-flash"];
const transientGeminiStatuses=new Set([404,429,503]);

async function generateGroqJson({systemPrompt,userText,images=[],temperature=.1,maxOutputTokens=1200,responseJsonSchema,signal}:GenerateJsonOptions){
  const key=process.env.GROQ_API_KEY;
  if(!key)throw new Error("GROQ_NOT_CONFIGURED");
  const hasImages=images.length>0;
  const userContent=hasImages
    ? [{type:"text",text:userText},...images.map(image=>({type:"image_url",image_url:{url:`data:${image.mimeType};base64,${image.data}`}}))]
    : userText;
  const responseFormat=responseJsonSchema&&!hasImages
    ? {type:"json_schema",json_schema:{name:"teal_response",strict:true,schema:responseJsonSchema}}
    : {type:"json_object"};
  const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{
    method:"POST",
    signal,
    headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},
    body:JSON.stringify({
      model:hasImages?"qwen/qwen3.6-27b":"openai/gpt-oss-20b",
      messages:[{role:"system",content:systemPrompt},{role:"user",content:userContent}],
      response_format:responseFormat,
      temperature,
      max_completion_tokens:maxOutputTokens,
    }),
  });
  if(!response.ok){
    const body=await response.json().catch(()=>null) as{error?:{code?:string}}|null;
    throw new Error(`GROQ_${response.status}_${body?.error?.code??"REQUEST_FAILED"}`);
  }
  const body=await response.json() as{choices?:Array<{message?:{content?:string}}>};
  const content=body.choices?.[0]?.message?.content?.trim();
  if(!content)throw new Error("GROQ_EMPTY_RESPONSE");
  try{return JSON.parse(content) as unknown}catch{throw new Error("GROQ_INVALID_JSON")}
}

export async function generateGeminiJson(options:GenerateJsonOptions){
  const {systemPrompt,userText,images=[],temperature=.1,maxOutputTokens=1200,responseJsonSchema,signal}=options;
  const key=process.env.GEMINI_API_KEY;
  if(!key){
    if(process.env.GROQ_API_KEY)return generateGroqJson(options);
    throw new Error("AI_NOT_CONFIGURED");
  }
  const parts:Array<Record<string,unknown>>=[{text:userText},...images.map(image=>({inlineData:{mimeType:image.mimeType,data:image.data}}))];
  const requestBody=JSON.stringify({systemInstruction:{parts:[{text:systemPrompt}]},contents:[{role:"user",parts}],generationConfig:{responseMimeType:"application/json",responseJsonSchema,temperature,maxOutputTokens,thinkingConfig:{thinkingLevel:"minimal"}}});
  let lastError="GEMINI_REQUEST_FAILED",canUseFallback=false;
  for(const model of geminiModels){
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:"POST",signal,headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:requestBody});
    if(!response.ok){
      const body=await response.json().catch(()=>null) as{error?:{status?:string}}|null;
      lastError=`GEMINI_${response.status}_${body?.error?.status??"REQUEST_FAILED"}`;
      canUseFallback=transientGeminiStatuses.has(response.status);
      if(canUseFallback)continue;
      throw new Error(lastError);
    }
    const body=await response.json() as{candidates?:Array<{finishReason?:string;content?:{parts?:Array<{text?:string}>}}>};
    const content=body.candidates?.[0]?.content?.parts?.map(part=>part.text??"").join("").trim();
    if(!content){lastError=`GEMINI_EMPTY_${body.candidates?.[0]?.finishReason??"UNKNOWN"}`;canUseFallback=false;continue}
    try{return JSON.parse(content) as unknown}catch{lastError=`GEMINI_INVALID_JSON_${body.candidates?.[0]?.finishReason??"UNKNOWN"}`;canUseFallback=false}
  }
  if(canUseFallback&&process.env.GROQ_API_KEY)return generateGroqJson(options);
  throw new Error(lastError);
}
