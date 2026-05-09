import { Config, PhotoEditor } from "./PhotoEditor";

self.onmessage = async (event: MessageEvent) => {
  const { bitmap, config } = event.data as { bitmap: ImageBitmap; config: Config };

  try {
    const offscreenCanvas = createOffscreenCanvas(bitmap);
    const ctx = offscreenCanvas.getContext(
      "2d"
    ) as OffscreenCanvasRenderingContext2D;
    bitmap.close();

    if (!ctx) {
      self.postMessage({ error: "Failed to get canvas context" });
      return;
    }

    const editor = new PhotoEditor(ctx, offscreenCanvas, config);
    editor.applyFilters();
    editor.applyRotation();
    editor.applyColorAdjustments();
    editor.applyHazeEffect();
    editor.applySkinToneAdjustments();
    editor.applyYellowBalance();

    const blob = await offscreenCanvas.convertToBlob({ type: "image/png" });
    self.postMessage({ blob });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Failed to process image",
    });
  }
};

const createOffscreenCanvas = (bitmap: ImageBitmap): OffscreenCanvas => {
  const offscreenCanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = offscreenCanvas.getContext(
    "2d"
  ) as OffscreenCanvasRenderingContext2D;
  if (ctx) ctx.drawImage(bitmap, 0, 0);
  return offscreenCanvas;
};
