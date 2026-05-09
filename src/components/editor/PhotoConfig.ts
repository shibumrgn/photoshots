export interface IPhotoConfig {
  blur?: number;
  brightness?: number;
  contrast?: number;
  greyScale?: boolean;
  rotate?: 90 | 180 | 270 | 360;
  red?: number;
  green?: number;
  blue?: number;
}

export const DEFAULT_PHOTO_CONFIG: IPhotoConfig = {
  brightness: 1,
  contrast: 1,
  blur: 0,
  red: 0,
  green: 0,
  blue: 0,
};

export const processPhotoConfig = (
  canvas: HTMLCanvasElement,
  config: IPhotoConfig
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./photoWorker.ts", import.meta.url));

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
