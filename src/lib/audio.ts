const aliases:Record<string,string>={
  "audio/webm":"audio/webm","video/webm":"audio/webm",
  "audio/wav":"audio/wav","audio/x-wav":"audio/wav","audio/wave":"audio/wav","audio/vnd.wave":"audio/wav",
  "audio/mpeg":"audio/mpeg","audio/mp3":"audio/mpeg",
  "audio/mp4":"audio/mp4","audio/x-m4a":"audio/mp4","audio/m4a":"audio/mp4",
  "audio/ogg":"audio/ogg","application/ogg":"audio/ogg",
  "audio/aac":"audio/aac","audio/x-aac":"audio/aac",
};

const extensions:Record<string,string>={"audio/webm":"webm","audio/wav":"wav","audio/mpeg":"mp3","audio/mp4":"m4a","audio/ogg":"ogg","audio/aac":"aac"};

export function normalizeAudioMimeType(mimeType:string,fileName=""):string|null{
  const base=mimeType.toLocaleLowerCase("en").split(";",1)[0].trim();
  if(aliases[base])return aliases[base];
  const extension=fileName.toLocaleLowerCase("en").split(".").pop();
  if(!extension)return null;
  return({webm:"audio/webm",wav:"audio/wav",mp3:"audio/mpeg",mp4:"audio/mp4",m4a:"audio/mp4",ogg:"audio/ogg",oga:"audio/ogg",aac:"audio/aac"} as Record<string,string>)[extension]??null;
}

export function audioFileName(mimeType:string,fileName=""):string{
  const normalized=normalizeAudioMimeType(mimeType,fileName)??"audio/webm";
  return`nota-voz.${extensions[normalized]??"webm"}`;
}

export const acceptedAudioTypes="audio/webm,audio/wav,audio/x-wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/aac,.webm,.wav,.mp3,.mp4,.m4a,.ogg,.aac";
