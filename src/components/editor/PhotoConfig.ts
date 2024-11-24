// Removed Jimp import

export interface IPhotoConfig {
  uid?: string;
  blur?: number;
  brightness?: number;
  contrast?: number;
  greyScale?: boolean;
  flip?: {
    x: boolean;
    y: boolean;
  };
  rotate?: 90 | 180 | 270 | 360;
  gaussianBlur?: number;
  red?: number;
  green?: number;
  blue?: number;
}

export const processPhotoConfig = (
  canvas: HTMLCanvasElement,
  config: IPhotoConfig
): HTMLCanvasElement => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  let filter = "";

  // Apply configurations
  if (config.blur && config.blur > 0) {
    filter += `blur(${config.blur}px) `;
  }
  if (config.gaussianBlur && config.gaussianBlur > 0) {
    filter += `blur(${config.gaussianBlur}px) `;
  }
  if (config.brightness) {
    filter += `brightness(${config.brightness}) `;
  }
  if (config.contrast) {
    filter += `contrast(${config.contrast}) `;
  }
  if (config.greyScale) {
    filter += `grayscale(100%) `;
  }

  if (filter) {
    ctx.filter = filter.trim();
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = "none"; // Reset filter
  }

  if (config.rotate) {
    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return canvas;

    tempCanvas.width = canvas.height;
    tempCanvas.height = canvas.width;
    tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
    tempCtx.rotate((config.rotate * Math.PI) / 180);
    tempCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    canvas.width = tempCanvas.width;
    canvas.height = tempCanvas.height;
    ctx.drawImage(tempCanvas, 0, 0);
  }

  if (config.red || config.green || config.blue) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (config.red) data[i] = Math.min(255, data[i] + config.red);
      if (config.green) data[i + 1] = Math.min(255, data[i + 1] + config.green);
      if (config.blue) data[i + 2] = Math.min(255, data[i + 2] + config.blue);
    }
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas;
};
