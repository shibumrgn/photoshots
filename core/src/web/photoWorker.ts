import { PhotoProcessingConfig } from "../config.js";
import { processRgbaImage } from "../core/processRgbaImage.js";

self.onmessage = async (event: MessageEvent) => {
  const { bitmap, config } = event.data as {
    bitmap: ImageBitmap;
    config: PhotoProcessingConfig;
  };

  try {
    const sourceCanvas = createOffscreenCanvas(bitmap);
    const sourceCtx = sourceCanvas.getContext("2d");
    bitmap.close();

    if (!sourceCtx) {
      self.postMessage({ error: "Failed to get canvas context" });
      return;
    }

    const imageData = sourceCtx.getImageData(
      0,
      0,
      sourceCanvas.width,
      sourceCanvas.height
    );
    const processed = processRgbaImage({
      data: imageData.data,
      width: imageData.width,
      height: imageData.height,
      config,
    });
    const outputCanvas = new OffscreenCanvas(processed.width, processed.height);
    const outputCtx = outputCanvas.getContext("2d");

    if (!outputCtx) {
      self.postMessage({ error: "Failed to create output canvas context" });
      return;
    }

    outputCtx.putImageData(
      new ImageData(processed.data, processed.width, processed.height),
      0,
      0
    );

    const blob = await outputCanvas.convertToBlob({ type: "image/png" });
    self.postMessage({ blob });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Failed to process image",
    });
  }
};

const createOffscreenCanvas = (bitmap: ImageBitmap): OffscreenCanvas => {
  const offscreenCanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = offscreenCanvas.getContext("2d");
  if (ctx) ctx.drawImage(bitmap, 0, 0);
  return offscreenCanvas;
};
