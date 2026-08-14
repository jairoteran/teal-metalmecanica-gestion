type GeminiImage={mimeType:string;data:string};

export async function generateGeminiJson({systemPrompt,userText,images=[],temperature=.1,maxOutputTokens=1200,signal}:{systemPrompt:string;userText:string;images?:GeminiImage[];temperature?:number;maxOutputTokens?:number;signal?:AbortSignal}){
  const key=process.env.GEMINI_API_KEY;
  if(!key)throw new Error("GEMINI_NOT_CONFIGURED");
  const parts:Array<Record<string,unknown>>=[{text:userText},...images.map(image=>({inlineData:{mimeType:image.mimeType,data:image.data}}))];
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent",{
    method:"POST",signal,headers:{"x-goog-api-key":key,"Content-Type":"application/json"},
    body:JSON.stringify({systemInstruction:{parts:[{text:systemPrompt}]},contents:[{role:"user",parts}],generationConfig:{responseMimeType:"application/json",temperature,maxOutputTokens,thinkingConfig:{thinkingLevel:"minimal"}}}),
  });
  if(!response.ok)throw new Error(`GEMINI_${response.status}`);
  const body=await response.json() as{candidates?:Array<{content?:{parts?:Array<{text?:string}>}}>};
  const content=body.candidates?.[0]?.content?.parts?.map(part=>part.text??"").join("").trim();
  if(!content)throw new Error("GEMINI_EMPTY");
  return JSON.parse(content) as unknown;
}
