export interface Config {
  blur?: number;
  gaussianBlur?: number;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  greyScale?: boolean;
  rotate?: number;
  red?: number;
  green?: number;
  blue?: number;
}

export class PhotoEditor {
  private ctx: OffscreenCanvasRenderingContext2D;
  private offscreenCanvas: OffscreenCanvas;
  private config: Config;

  constructor(
    ctx: OffscreenCanvasRenderingContext2D,
    offscreenCanvas: OffscreenCanvas,
    config: Config
  ) {
    this.ctx = ctx;
    this.offscreenCanvas = offscreenCanvas;
    this.config = config;
  }

  applyFilters(): void {
    let filter = "";

    if (this.config.blur && this.config.blur > 0)
      filter += `blur(${this.config.blur}px) `;
    if (this.config.gaussianBlur && this.config.gaussianBlur > 0)
      filter += `blur(${this.config.gaussianBlur}px) `;
    if (this.config.brightness)
      filter += `brightness(${this.config.brightness}) `;
    if (this.config.contrast) filter += `contrast(${this.config.contrast}) `;
    if (this.config.saturation) filter += `saturate(${this.config.saturation}) `;
    if (this.config.greyScale) filter += `grayscale(100%) `;

    if (filter) {
      this.ctx.filter = filter.trim();
      this.ctx.drawImage(this.offscreenCanvas, 0, 0);
      this.ctx.filter = "none"; // Reset filter
    }
  }

  applyRotation(): void {
    if (this.config.rotate) {
      const tempCanvas = new OffscreenCanvas(
        this.offscreenCanvas.height,
        this.offscreenCanvas.width
      );
      const tempCtx = tempCanvas.getContext(
        "2d"
      ) as OffscreenCanvasRenderingContext2D;
      if (!tempCtx) return;

      tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
      tempCtx.rotate((this.config.rotate * Math.PI) / 180);
      tempCtx.drawImage(
        this.offscreenCanvas,
        -this.offscreenCanvas.width / 2,
        -this.offscreenCanvas.height / 2
      );
      this.offscreenCanvas.width = tempCanvas.width;
      this.offscreenCanvas.height = tempCanvas.height;
      this.ctx.drawImage(tempCanvas, 0, 0);
    }
  }

  applyColorAdjustments(): void {
    if (this.config.red || this.config.green || this.config.blue) {
      const imageData = this.ctx.getImageData(
        0,
        0,
        this.offscreenCanvas.width,
        this.offscreenCanvas.height
      );
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        if (this.config.red) data[i] = Math.min(255, data[i] + this.config.red);
        if (this.config.green)
          data[i + 1] = Math.min(255, data[i + 1] + this.config.green);
        if (this.config.blue)
          data[i + 2] = Math.min(255, data[i + 2] + this.config.blue);
      }
      this.ctx.putImageData(imageData, 0, 0);
    }
  }
}
