export interface Config {
  blur?: number;
  brightness?: number;
  contrast?: number;
  greyScale?: boolean;
  rotate?: number;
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
    if (
      typeof this.config.brightness === "number" &&
      this.config.brightness !== 1
    )
      filter += `brightness(${Math.max(0, this.config.brightness)}) `;
    if (
      typeof this.config.contrast === "number" &&
      this.config.contrast !== 1
    )
      filter += `contrast(${Math.max(0, this.config.contrast)}) `;
    if (this.config.greyScale) filter += `grayscale(100%) `;

    if (filter) {
      const sourceCanvas = new OffscreenCanvas(
        this.offscreenCanvas.width,
        this.offscreenCanvas.height
      );
      const sourceCtx = sourceCanvas.getContext("2d");
      if (!sourceCtx) return;

      sourceCtx.drawImage(this.offscreenCanvas, 0, 0);
      this.ctx.clearRect(0, 0, this.offscreenCanvas.width, this.offscreenCanvas.height);
      this.ctx.filter = filter.trim();
      this.ctx.drawImage(sourceCanvas, 0, 0);
      this.ctx.filter = "none";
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
        if (this.config.red)
          data[i] = clampColor(data[i] + this.config.red);
        if (this.config.green)
          data[i + 1] = clampColor(data[i + 1] + this.config.green);
        if (this.config.blue)
          data[i + 2] = clampColor(data[i + 2] + this.config.blue);
      }
      this.ctx.putImageData(imageData, 0, 0);
    }
  }

  applyHazeEffect(): void {
    const haze = Math.max(0, Math.min(100, this.config.haze ?? 0));

    if (haze <= 0) {
      return;
    }

    const hazeStrength = haze / 100;
    const imageData = this.ctx.getImageData(
      0,
      0,
      this.offscreenCanvas.width,
      this.offscreenCanvas.height
    );
    const data = imageData.data;
    const hazeColor = getHazeColor(
      this.config.hazeRed ?? 90,
      this.config.hazeGreen ?? 95,
      this.config.hazeBlue ?? 100
    );

    for (let i = 0; i < data.length; i += 4) {
      const red = data[i];
      const green = data[i + 1];
      const blue = data[i + 2];
      const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      const shadowLift = (1 - luminance) * hazeStrength * 28;
      const contrastAmount = 1 - hazeStrength * 0.28;
      const mistAmount = hazeStrength * (0.16 + (1 - luminance) * 0.14);

      const softenedRed = (red - 128) * contrastAmount + 128 + shadowLift;
      const softenedGreen = (green - 128) * contrastAmount + 128 + shadowLift;
      const softenedBlue = (blue - 128) * contrastAmount + 128 + shadowLift;

      data[i] = clampColor(blend(softenedRed, hazeColor.red, mistAmount));
      data[i + 1] = clampColor(blend(softenedGreen, hazeColor.green, mistAmount));
      data[i + 2] = clampColor(blend(softenedBlue, hazeColor.blue, mistAmount));
    }

    this.ctx.putImageData(imageData, 0, 0);
  }

  applySkinToneAdjustments(): void {
    const warmth = this.config.skinWarmth ?? 0;
    const brightness = this.config.skinBrightness ?? 0;
    const smoothness = Math.max(0, Math.min(40, this.config.skinSmoothness ?? 0));
    const glow = Math.max(0, Math.min(40, this.config.skinGlow ?? 0));
    const gloss = Math.max(0, Math.min(40, this.config.skinGloss ?? 0));

    if (
      warmth === 0 &&
      brightness === 0 &&
      smoothness === 0 &&
      glow === 0 &&
      gloss === 0
    ) {
      return;
    }

    const width = this.offscreenCanvas.width;
    const height = this.offscreenCanvas.height;
    const imageData = this.ctx.getImageData(0, 0, width, height);
    const source = new Uint8ClampedArray(imageData.data);
    const mask = createSkinMask(source, width, height);
    const softRadius = Math.max(
      0,
      Math.min(30, Math.round(this.config.skinSoftRadius ?? 0))
    );
    softenMask(mask, width, height, softRadius);

    const smoothFactor = smoothness / 100;
    const smoothRadius = getSkinSmoothRadius(smoothFactor);
    const glowFactor = glow / 40;
    const glossFactor = gloss / 40;
    const data = imageData.data;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const pixelIndex = y * width + x;
        const maskStrength = mask[pixelIndex] / 255;

        if (maskStrength <= 0) {
          continue;
        }

        const dataIndex = pixelIndex * 4;
        let red = source[dataIndex];
        let green = source[dataIndex + 1];
        let blue = source[dataIndex + 2];

        if (smoothFactor > 0) {
          const average = getLocalAverage(
            source,
            mask,
            width,
            height,
            x,
            y,
            smoothRadius
          );
          red = blend(red, average.red, smoothFactor * maskStrength);
          green = blend(green, average.green, smoothFactor * maskStrength);
          blue = blend(blue, average.blue, smoothFactor * maskStrength);
        }

        const toneStrength = maskStrength * 0.85;
        let adjustedRed =
          red + (brightness + warmth * 0.65) * toneStrength;
        let adjustedGreen =
          green + (brightness + warmth * 0.18) * toneStrength;
        let adjustedBlue =
          blue + (brightness - warmth * 0.55) * toneStrength;

        if (glowFactor > 0) {
          const luminance =
            (0.299 * adjustedRed + 0.587 * adjustedGreen + 0.114 * adjustedBlue) /
            255;
          const glowStrength =
            maskStrength * glowFactor * (0.35 + Math.min(1, luminance) * 0.65);
          adjustedRed = blend(adjustedRed, 255, glowStrength * 0.18);
          adjustedGreen = blend(adjustedGreen, 246, glowStrength * 0.14);
          adjustedBlue = blend(adjustedBlue, 232, glowStrength * 0.1);
        }

        if (glossFactor > 0) {
          const luminance =
            (0.299 * adjustedRed + 0.587 * adjustedGreen + 0.114 * adjustedBlue) /
            255;
          const highlightBias = Math.pow(Math.min(1, luminance), 1.7);
          const midtoneBias = Math.max(0, 1 - Math.abs(luminance - 0.68) * 2.2);
          const glossStrength =
            maskStrength * glossFactor * (highlightBias * 0.75 + midtoneBias * 0.25);
          const pearlyRed = Math.min(255, adjustedRed + 36);
          const pearlyGreen = Math.min(255, adjustedGreen + 32);
          const pearlyBlue = Math.min(255, adjustedBlue + 26);

          adjustedRed = blend(adjustedRed, pearlyRed, glossStrength * 0.42);
          adjustedGreen = blend(adjustedGreen, pearlyGreen, glossStrength * 0.38);
          adjustedBlue = blend(adjustedBlue, pearlyBlue, glossStrength * 0.3);
        }

        data[dataIndex] = clampColor(adjustedRed);
        data[dataIndex + 1] = clampColor(adjustedGreen);
        data[dataIndex + 2] = clampColor(adjustedBlue);
      }
    }

    this.ctx.putImageData(imageData, 0, 0);
  }

  applyYellowBalance(): void {
    const yellowBalance = Math.max(
      -100,
      Math.min(100, this.config.yellowBalance ?? 0)
    );

    if (yellowBalance === 0) {
      return;
    }

    const strength = Math.abs(yellowBalance) / 1000;
    const saturationBoost = yellowBalance > 0 ? (yellowBalance / 100) * 0.08 : 0;
    const imageData = this.ctx.getImageData(
      0,
      0,
      this.offscreenCanvas.width,
      this.offscreenCanvas.height
    );
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      const red = data[i];
      const green = data[i + 1];
      const blue = data[i + 2];

      if (yellowBalance > 0) {
        const yellowExcess = Math.max(0, (red + green) / 2 - blue);
        const reducedRed = red - yellowExcess * strength * 0.25;
        const reducedGreen = green - yellowExcess * strength * 0.35;
        const reducedBlue = blue + yellowExcess * strength * 0.55;
        const saturated = boostSaturation(
          reducedRed,
          reducedGreen,
          reducedBlue,
          saturationBoost
        );

        data[i] = clampColor(saturated.red);
        data[i + 1] = clampColor(saturated.green);
        data[i + 2] = clampColor(saturated.blue);
        continue;
      }

      data[i] = clampColor(red + 255 * strength * 0.35);
      data[i + 1] = clampColor(green + 255 * strength * 0.28);
      data[i + 2] = clampColor(blue - 255 * strength * 0.22);
    }

    this.ctx.putImageData(imageData, 0, 0);
  }
}

const clampColor = (value: number) => Math.max(0, Math.min(255, value));

const boostSaturation = (
  red: number,
  green: number,
  blue: number,
  amount: number
) => {
  const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;

  return {
    red: luminance + (red - luminance) * (1 + amount),
    green: luminance + (green - luminance) * (1 + amount),
    blue: luminance + (blue - luminance) * (1 + amount),
  };
};

const getHazeColor = (red: number, green: number, blue: number) => {
  const safeRed = Math.max(0, Math.min(100, red));
  const safeGreen = Math.max(0, Math.min(100, green));
  const safeBlue = Math.max(0, Math.min(100, blue));
  const maxChannel = Math.max(safeRed, safeGreen, safeBlue, 1);
  const base = 205;
  const range = 50;

  return {
    red: base + (safeRed / maxChannel) * range,
    green: base + (safeGreen / maxChannel) * range,
    blue: base + (safeBlue / maxChannel) * range,
  };
};

const createSkinMask = (
  data: Uint8ClampedArray,
  width: number,
  height: number
) => {
  const mask = new Uint8ClampedArray(width * height);

  for (let index = 0; index < mask.length; index += 1) {
    const dataIndex = index * 4;
    const red = data[dataIndex];
    const green = data[dataIndex + 1];
    const blue = data[dataIndex + 2];
    const maxChannel = Math.max(red, green, blue);
    const minChannel = Math.min(red, green, blue);
    const y = 0.299 * red + 0.587 * green + 0.114 * blue;
    const cb = 128 - 0.168736 * red - 0.331264 * green + 0.5 * blue;
    const cr = 128 + 0.5 * red - 0.418688 * green - 0.081312 * blue;
    const rgbSkin =
      red > 45 &&
      green > 35 &&
      blue > 20 &&
      red > blue &&
      red >= green * 0.92 &&
      maxChannel - minChannel > 12;
    const ycbcrSkin =
      y > 55 && cb >= 77 && cb <= 135 && cr >= 132 && cr <= 180;

    if (rgbSkin && ycbcrSkin) {
      const chromaCenter =
        1 -
        Math.min(
          1,
          (Math.abs(cb - 105) / 42 + Math.abs(cr - 155) / 36) / 2
        );
      mask[index] = Math.round(100 + chromaCenter * 155);
    }
  }

  return mask;
};

const softenMask = (
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
) => {
  if (radius <= 0) {
    return;
  }

  const horizontal = new Float32Array(mask.length);
  const diameter = radius * 2 + 1;

  for (let y = 0; y < height; y += 1) {
    let total = 0;

    for (let sampleX = -radius; sampleX <= radius; sampleX += 1) {
      const clampedX = Math.max(0, Math.min(width - 1, sampleX));
      total += mask[y * width + clampedX];
    }

    for (let x = 0; x < width; x += 1) {
      horizontal[y * width + x] = total / diameter;

      const removeX = Math.max(0, x - radius);
      const addX = Math.min(width - 1, x + radius + 1);
      total += mask[y * width + addX] - mask[y * width + removeX];
    }
  }

  for (let x = 0; x < width; x += 1) {
    let total = 0;

    for (let sampleY = -radius; sampleY <= radius; sampleY += 1) {
      const clampedY = Math.max(0, Math.min(height - 1, sampleY));
      total += horizontal[clampedY * width + x];
    }

    for (let y = 0; y < height; y += 1) {
      mask[y * width + x] = Math.round(total / diameter);

      const removeY = Math.max(0, y - radius);
      const addY = Math.min(height - 1, y + radius + 1);
      total += horizontal[addY * width + x] - horizontal[removeY * width + x];
    }
  }
};

const getSkinSmoothRadius = (smoothFactor: number) => {
  if (smoothFactor <= 0) {
    return 0;
  }

  return Math.max(1, Math.round(1 + smoothFactor * 3));
};

const getLocalAverage = (
  data: Uint8ClampedArray,
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  radius = 1
) => {
  let red = 0;
  let green = 0;
  let blue = 0;
  let weight = 0;

  for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
    const sampleY = y + offsetY;
    if (sampleY < 0 || sampleY >= height) {
      continue;
    }

    for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
      const sampleX = x + offsetX;
      if (sampleX < 0 || sampleX >= width) {
        continue;
      }

      const sampleIndex = sampleY * width + sampleX;
      const maskWeight = mask[sampleIndex] / 255;
      if (maskWeight <= 0) {
        continue;
      }

      const dataIndex = sampleIndex * 4;
      red += data[dataIndex] * maskWeight;
      green += data[dataIndex + 1] * maskWeight;
      blue += data[dataIndex + 2] * maskWeight;
      weight += maskWeight;
    }
  }

  if (weight === 0) {
    const dataIndex = (y * width + x) * 4;
    return {
      red: data[dataIndex],
      green: data[dataIndex + 1],
      blue: data[dataIndex + 2],
    };
  }

  return {
    red: red / weight,
    green: green / weight,
    blue: blue / weight,
  };
};

const blend = (source: number, target: number, amount: number) =>
  source + (target - source) * Math.max(0, Math.min(1, amount));
