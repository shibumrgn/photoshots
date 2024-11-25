import { Config, PhotoEditor } from "./PhotoEditor";

self.onmessage = async (event: MessageEvent) => {
  const { canvas, config } = event.data as { canvas: string; config: Config };
  try {
    const bitmap = await fetchImageBitmap(canvas);
    const offscreenCanvas = createOffscreenCanvas(bitmap);
    const ctx = offscreenCanvas.getContext(
      "2d"
    ) as OffscreenCanvasRenderingContext2D;
    if (!ctx) return;

    const editor = new PhotoEditor(ctx, offscreenCanvas, config);
    editor.applyFilters();
    editor.applyRotation();
    editor.applyColorAdjustments();

    const processedBlob = await offscreenCanvas.convertToBlob();
    const url = URL.createObjectURL(processedBlob);
    self.postMessage(url);
  } catch (error) {
    console.error("Error processing image:", error);
  }
};

const fetchImageBitmap = async (canvas: string): Promise<ImageBitmap> => {
  const response = await fetch(canvas);
  const blob = await response.blob();
  return await createImageBitmap(blob);
};

const createOffscreenCanvas = (bitmap: ImageBitmap): OffscreenCanvas => {
  const offscreenCanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = offscreenCanvas.getContext(
    "2d"
  ) as OffscreenCanvasRenderingContext2D;
  if (ctx) ctx.drawImage(bitmap, 0, 0);
  return offscreenCanvas;
};
