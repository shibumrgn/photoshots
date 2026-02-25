// Removed Jimp import

export interface IPhotoConfig {
  uid?: string;
  blur?: number;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  greyScale?: boolean;
  flip?: {
    x: boolean;
    y: boolean;
  };
  rotate?: number;
  gaussianBlur?: number;
  red?: number;
  green?: number;
  blue?: number;
}

export const processPhotoConfig = (
  canvas: HTMLCanvasElement,
  config: IPhotoConfig
): Promise<HTMLCanvasElement> => {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./photoWorker.ts", import.meta.url));
    worker.postMessage({ canvas: canvas.toDataURL(), config });

    worker.onmessage = (event) => {
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Failed to get canvas context"));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve(canvas);
      };
      img.src = event.data;
    };

    worker.onerror = (error) => {
      reject(error);
    };
  });
};
