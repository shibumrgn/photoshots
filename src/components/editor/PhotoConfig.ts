export interface IPhotoConfig {
  blur?: number;
  brightness?: number;
  contrast?: number;
  greyScale?: boolean;
  rotate?: 90 | 180 | 270 | 360;
  red?: number;
  green?: number;
  blue?: number;
  yellowBalance?: number;
  haze?: number;
  hazeRed?: number;
  hazeGreen?: number;
  hazeBlue?: number;
  rawSourceType?: "arw";
  rawExposure?: number;
  rawUseCameraWhiteBalance?: boolean;
  rawTemperature?: number;
  rawTint?: number;
  skinToneEnabled?: boolean;
  skinWarmth?: number;
  skinBrightness?: number;
  skinSmoothness?: number;
  skinSoftRadius?: number;
  skinGlow?: number;
  skinGloss?: number;
}

export const DEFAULT_PHOTO_CONFIG: IPhotoConfig = {
  brightness: 1,
  contrast: 1,
  blur: 0,
  red: 0,
  green: 0,
  blue: 0,
  yellowBalance: 0,
  haze: 0,
  hazeRed: 90,
  hazeGreen: 95,
  hazeBlue: 100,
  rawExposure: 0,
  rawUseCameraWhiteBalance: true,
  rawTemperature: 0,
  rawTint: 0,
  skinToneEnabled: true,
  skinWarmth: 0,
  skinBrightness: 0,
  skinSmoothness: 0,
  skinSoftRadius: 0,
  skinGlow: 0,
  skinGloss: 0,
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
