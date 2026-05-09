import { PhotoProcessingConfig } from "../config.js";

export const processPhotoConfig = (
  canvas: HTMLCanvasElement,
  config: PhotoProcessingConfig,
  options: { signal?: AbortSignal } = {}
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const worker = new Worker(new URL("./photoWorker.js", import.meta.url), {
      type: "module",
    });
    let isSettled = false;

    const settle = (callback: () => void) => {
      if (isSettled) {
        return;
      }

      isSettled = true;
      options.signal?.removeEventListener("abort", abortProcessing);
      worker.terminate();
      callback();
    };

    const abortProcessing = () => {
      settle(() => reject(createAbortError()));
    };

    options.signal?.addEventListener("abort", abortProcessing, { once: true });

    worker.onmessage = (event: MessageEvent<{ blob?: Blob; error?: string }>) => {
      if (event.data.error) {
        settle(() => reject(new Error(event.data.error)));
        return;
      }
      if (!event.data.blob) {
        settle(() => reject(new Error("Photo worker returned no image data")));
        return;
      }

      const blob = event.data.blob;
      settle(() => resolve(blob));
    };

    worker.onerror = (error) => {
      settle(() => reject(error));
    };

    createImageBitmap(canvas)
      .then((bitmap) => {
        if (options.signal?.aborted || isSettled) {
          bitmap.close();
          abortProcessing();
          return;
        }

        worker.postMessage({ bitmap, config }, [bitmap]);
      })
      .catch((error) => {
        settle(() => reject(error));
      });
  });
};

const createAbortError = () => new DOMException("Photo processing aborted", "AbortError");
