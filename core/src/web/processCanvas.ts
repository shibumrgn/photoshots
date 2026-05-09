import { PhotoProcessingConfig } from "../config.js";

export const processPhotoConfig = (
  canvas: HTMLCanvasElement,
  config: PhotoProcessingConfig
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./photoWorker.js", import.meta.url), {
      type: "module",
    });

    worker.onmessage = (event: MessageEvent<{ blob?: Blob; error?: string }>) => {
      worker.terminate();
      if (event.data.error) {
        reject(new Error(event.data.error));
        return;
      }
      if (!event.data.blob) {
        reject(new Error("Photo worker returned no image data"));
        return;
      }
      resolve(event.data.blob);
    };

    worker.onerror = (error) => {
      worker.terminate();
      reject(error);
    };

    createImageBitmap(canvas)
      .then((bitmap) => {
        worker.postMessage({ bitmap, config }, [bitmap]);
      })
      .catch((error) => {
        worker.terminate();
        reject(error);
      });
  });
};
