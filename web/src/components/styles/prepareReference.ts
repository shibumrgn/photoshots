import type { StyleReferenceDocument } from "@/server/mongodb";
import { analyzeCanvas } from "./styleAnalysis";

export const prepareReference = async (file: File): Promise<StyleReferenceDocument> => {
  if (file.size > 100 * 1024 * 1024) throw new Error(`${file.name} is too large (100 MB maximum).`);
  const { isLikelyArwFile, isLikelyHeicFile, isUnsupportedRawFile, DEFAULT_PHOTO_CONFIG } = await import("@/core");
  if (isUnsupportedRawFile(file)) throw new Error("Only Sony ARW RAW files are supported here.");
  let source: CanvasImageSource;
  let width: number;
  let height: number;
  if (isLikelyArwFile(file)) {
    const { decodeArwToCanvas } = await import("@/core/web");
    const canvas = await decodeArwToCanvas(new Uint8Array(await file.arrayBuffer()), { ...DEFAULT_PHOTO_CONFIG, rawSourceType: "arw" });
    source = canvas; width = canvas.width; height = canvas.height;
  } else {
    const blob = isLikelyHeicFile(file) ? await (await import("@/core/web")).convertHeicBlobToPng(file) : file;
    const bitmap = await createImageBitmap(blob);
    source = bitmap; width = bitmap.width; height = bitmap.height;
  }
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1000 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare this image.");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const analysis = analyzeCanvas(canvas);
    let preview = canvas.toDataURL("image/jpeg", 0.76);
    if (preview.length > 450_000) preview = canvas.toDataURL("image/jpeg", 0.48);
    if (preview.length > 450_000) throw new Error("Reference preview is too large. Try a different image.");
    return { fileName: file.name, preview, analysis };
  } finally {
    if (source instanceof ImageBitmap) source.close();
  }
};
