import { describe,expect,it } from "vitest";
import { audioFileName,normalizeAudioMimeType } from "@/lib/audio";

describe("compatibilidad de audio",()=>{
  it("acepta WebM con el códec que agrega Chrome",()=>expect(normalizeAudioMimeType("audio/webm;codecs=opus")).toBe("audio/webm"));
  it("normaliza M4A de Safari",()=>expect(normalizeAudioMimeType("audio/x-m4a")).toBe("audio/mp4"));
  it("reconoce un archivo por extensión cuando el navegador omite el tipo",()=>expect(normalizeAudioMimeType("","nota.WAV")).toBe("audio/wav"));
  it("asigna una extensión coherente al proveedor",()=>expect(audioFileName("audio/mp4")).toBe("nota-voz.m4a"));
});
