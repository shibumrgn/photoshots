import { PhotoProcessingConfig } from "../config";

export type ProcessRgbaImageInput = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  config?: PhotoProcessingConfig;
};

export type ProcessedRgbaImage = {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
};

export const processRgbaImage = ({
  data,
  width,
  height,
  config = {},
}: ProcessRgbaImageInput): ProcessedRgbaImage => {
  assertImageData(data, width, height);

  let image: ProcessedRgbaImage = {
    data: new Uint8ClampedArray(data),
    width,
    height,
  };

  image = applyBasicFilters(image, config);
  image = applyRotation(image, config.rotate);
  applyColorAdjustments(image.data, config);
  applySaturationAndColorIntensity(image.data, config);
  applyHazeEffect(image.data, image.width, image.height, config);
  applySkinToneAdjustments(image.data, image.width, image.height, config);
  applyYellowBalance(image.data, config);

  return image;
};

const assertImageData = (
  data: Uint8ClampedArray,
  width: number,
  height: number
) => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error("Image width and height must be positive integers.");
  }

  if (data.length !== width * height * 4) {
    throw new Error("RGBA data length does not match image dimensions.");
  }
};

const applyBasicFilters = (
  image: ProcessedRgbaImage,
  config: PhotoProcessingConfig
): ProcessedRgbaImage => {
  let data = image.data;
  const blurRadius = Math.max(0, Math.round(config.blur ?? 0));

  if (blurRadius > 0) {
    data = blurRgba(data, image.width, image.height, blurRadius);
  }

  const brightness =
    typeof config.brightness === "number" ? Math.max(0, config.brightness) : 1;
  const contrast =
    typeof config.contrast === "number" ? Math.max(0, config.contrast) : 1;
  const shouldAdjustTone =
    brightness !== 1 || contrast !== 1 || Boolean(config.greyScale);

  if (!shouldAdjustTone) {
    return { ...image, data };
  }

  const adjusted = new Uint8ClampedArray(data);

  for (let index = 0; index < adjusted.length; index += 4) {
    let red = adjusted[index] * brightness;
    let green = adjusted[index + 1] * brightness;
    let blue = adjusted[index + 2] * brightness;

    red = (red - 128) * contrast + 128;
    green = (green - 128) * contrast + 128;
    blue = (blue - 128) * contrast + 128;

    if (config.greyScale) {
      const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;
      red = luminance;
      green = luminance;
      blue = luminance;
    }

    adjusted[index] = clampColor(red);
    adjusted[index + 1] = clampColor(green);
    adjusted[index + 2] = clampColor(blue);
  }

  return {
    ...image,
    data: adjusted,
  };
};

const blurRgba = (
  source: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number
) => {
  const horizontal = new Uint8ClampedArray(source.length);
  const output = new Uint8ClampedArray(source.length);
  const diameter = radius * 2 + 1;

  for (let y = 0; y < height; y += 1) {
    const totals = [0, 0, 0, 0];

    for (let offset = -radius; offset <= radius; offset += 1) {
      const x = Math.max(0, Math.min(width - 1, offset));
      const index = (y * width + x) * 4;
      totals[0] += source[index];
      totals[1] += source[index + 1];
      totals[2] += source[index + 2];
      totals[3] += source[index + 3];
    }

    for (let x = 0; x < width; x += 1) {
      const targetIndex = (y * width + x) * 4;
      horizontal[targetIndex] = totals[0] / diameter;
      horizontal[targetIndex + 1] = totals[1] / diameter;
      horizontal[targetIndex + 2] = totals[2] / diameter;
      horizontal[targetIndex + 3] = totals[3] / diameter;

      const removeX = Math.max(0, x - radius);
      const addX = Math.min(width - 1, x + radius + 1);
      const removeIndex = (y * width + removeX) * 4;
      const addIndex = (y * width + addX) * 4;

      for (let channel = 0; channel < 4; channel += 1) {
        totals[channel] += horizontalSource(source, addIndex, channel) -
          horizontalSource(source, removeIndex, channel);
      }
    }
  }

  for (let x = 0; x < width; x += 1) {
    const totals = [0, 0, 0, 0];

    for (let offset = -radius; offset <= radius; offset += 1) {
      const y = Math.max(0, Math.min(height - 1, offset));
      const index = (y * width + x) * 4;
      totals[0] += horizontal[index];
      totals[1] += horizontal[index + 1];
      totals[2] += horizontal[index + 2];
      totals[3] += horizontal[index + 3];
    }

    for (let y = 0; y < height; y += 1) {
      const targetIndex = (y * width + x) * 4;
      output[targetIndex] = totals[0] / diameter;
      output[targetIndex + 1] = totals[1] / diameter;
      output[targetIndex + 2] = totals[2] / diameter;
      output[targetIndex + 3] = totals[3] / diameter;

      const removeY = Math.max(0, y - radius);
      const addY = Math.min(height - 1, y + radius + 1);
      const removeIndex = (removeY * width + x) * 4;
      const addIndex = (addY * width + x) * 4;

      for (let channel = 0; channel < 4; channel += 1) {
        totals[channel] += horizontal[addIndex + channel] -
          horizontal[removeIndex + channel];
      }
    }
  }

  return output;
};

const horizontalSource = (
  source: Uint8ClampedArray,
  index: number,
  channel: number
) => source[index + channel];

const applyRotation = (
  image: ProcessedRgbaImage,
  rotate: PhotoProcessingConfig["rotate"]
): ProcessedRgbaImage => {
  const normalized = ((rotate ?? 0) % 360) as 0 | 90 | 180 | 270;

  if (normalized === 0) {
    return image;
  }

  const outputWidth = normalized === 180 ? image.width : image.height;
  const outputHeight = normalized === 180 ? image.height : image.width;
  const output = new Uint8ClampedArray(outputWidth * outputHeight * 4);

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      let targetX = x;
      let targetY = y;

      if (normalized === 90) {
        targetX = image.height - 1 - y;
        targetY = x;
      } else if (normalized === 180) {
        targetX = image.width - 1 - x;
        targetY = image.height - 1 - y;
      } else if (normalized === 270) {
        targetX = y;
        targetY = image.width - 1 - x;
      }

      const sourceIndex = (y * image.width + x) * 4;
      const targetIndex = (targetY * outputWidth + targetX) * 4;
      output[targetIndex] = image.data[sourceIndex];
      output[targetIndex + 1] = image.data[sourceIndex + 1];
      output[targetIndex + 2] = image.data[sourceIndex + 2];
      output[targetIndex + 3] = image.data[sourceIndex + 3];
    }
  }

  return {
    data: output,
    width: outputWidth,
    height: outputHeight,
  };
};

const applyColorAdjustments = (
  data: Uint8ClampedArray,
  config: PhotoProcessingConfig
) => {
  if (!config.red && !config.green && !config.blue) {
    return;
  }

  for (let index = 0; index < data.length; index += 4) {
    if (config.red) data[index] = clampColor(data[index] + config.red);
    if (config.green) data[index + 1] = clampColor(data[index + 1] + config.green);
    if (config.blue) data[index + 2] = clampColor(data[index + 2] + config.blue);
  }
};

const applySaturationAndColorIntensity = (
  data: Uint8ClampedArray,
  config: PhotoProcessingConfig
) => {
  const saturation = Math.max(-100, Math.min(100, config.saturation ?? 0));
  const colorIntensity = Math.max(
    -100,
    Math.min(100, config.colorIntensity ?? 0)
  );

  if (saturation === 0 && colorIntensity === 0) {
    return;
  }

  for (let index = 0; index < data.length; index += 4) {
    let red = data[index];
    let green = data[index + 1];
    let blue = data[index + 2];

    if (saturation !== 0) {
      const amount = saturation / 100;
      const adjusted = adjustSaturation(red, green, blue, amount);
      red = adjusted.red;
      green = adjusted.green;
      blue = adjusted.blue;
    }

    if (colorIntensity !== 0) {
      const amount = getColorIntensityAmount(
        red,
        green,
        blue,
        colorIntensity / 100
      );
      const adjusted = adjustSaturation(red, green, blue, amount);
      red = adjusted.red;
      green = adjusted.green;
      blue = adjusted.blue;
    }

    data[index] = clampColor(red);
    data[index + 1] = clampColor(green);
    data[index + 2] = clampColor(blue);
  }
};

const adjustSaturation = (
  red: number,
  green: number,
  blue: number,
  amount: number
) => {
  const luminance = getLuminance(red, green, blue);
  const multiplier = Math.max(0, 1 + amount);

  return {
    red: luminance + (red - luminance) * multiplier,
    green: luminance + (green - luminance) * multiplier,
    blue: luminance + (blue - luminance) * multiplier,
  };
};

const getColorIntensityAmount = (
  red: number,
  green: number,
  blue: number,
  intensity: number
) => {
  const maxChannel = Math.max(red, green, blue);
  const minChannel = Math.min(red, green, blue);
  const currentSaturation = maxChannel === 0 ? 0 : (maxChannel - minChannel) / maxChannel;
  const mutedBoost = 1 - currentSaturation;
  const skinProtection = isLikelySkinColor(red, green, blue) ? 0.45 : 1;
  const directionStrength =
    intensity > 0
      ? mutedBoost * mutedBoost * skinProtection
      : 0.35 + currentSaturation * 0.65;

  return intensity * directionStrength;
};

const applyHazeEffect = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  config: PhotoProcessingConfig
) => {
  const haze = Math.max(0, Math.min(100, config.haze ?? 0));

  if (haze <= 0) {
    return;
  }

  const hazeStrength = haze / 100;
  const hazeColor = getHazeColor(
    config.hazeRed ?? 90,
    config.hazeGreen ?? 95,
    config.hazeBlue ?? 100
  );

  for (let index = 0; index < width * height * 4; index += 4) {
    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
    const shadowLift = (1 - luminance) * hazeStrength * 28;
    const contrastAmount = 1 - hazeStrength * 0.28;
    const mistAmount = hazeStrength * (0.16 + (1 - luminance) * 0.14);

    const softenedRed = (red - 128) * contrastAmount + 128 + shadowLift;
    const softenedGreen = (green - 128) * contrastAmount + 128 + shadowLift;
    const softenedBlue = (blue - 128) * contrastAmount + 128 + shadowLift;

    data[index] = clampColor(blend(softenedRed, hazeColor.red, mistAmount));
    data[index + 1] = clampColor(blend(softenedGreen, hazeColor.green, mistAmount));
    data[index + 2] = clampColor(blend(softenedBlue, hazeColor.blue, mistAmount));
  }
};

const applySkinToneAdjustments = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  config: PhotoProcessingConfig
) => {
  if (config.skinToneEnabled === false) {
    return;
  }

  const warmth = config.skinWarmth ?? 0;
  const brightness = config.skinBrightness ?? 0;
  const smoothness = Math.max(0, Math.min(40, config.skinSmoothness ?? 0));
  const glow = Math.max(0, Math.min(40, config.skinGlow ?? 0));
  const gloss = Math.max(0, Math.min(40, config.skinGloss ?? 0));

  if (
    warmth === 0 &&
    brightness === 0 &&
    smoothness === 0 &&
    glow === 0 &&
    gloss === 0
  ) {
    return;
  }

  const source = new Uint8ClampedArray(data);
  const mask = createSkinMask(source, width, height);
  const softRadius = Math.max(
    0,
    Math.min(30, Math.round(config.skinSoftRadius ?? 0))
  );
  softenMask(mask, width, height, softRadius);

  const smoothFactor = smoothness / 100;
  const smoothRadius = getSkinSmoothRadius(smoothFactor);
  const glowFactor = glow / 40;
  const glossFactor = gloss / 40;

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
      let adjustedRed = red + (brightness + warmth * 0.65) * toneStrength;
      let adjustedGreen = green + (brightness + warmth * 0.18) * toneStrength;
      let adjustedBlue = blue + (brightness - warmth * 0.55) * toneStrength;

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
};

const applyYellowBalance = (
  data: Uint8ClampedArray,
  config: PhotoProcessingConfig
) => {
  const yellowBalance = Math.max(-100, Math.min(100, config.yellowBalance ?? 0));

  if (yellowBalance === 0) {
    return;
  }

  const strength = Math.abs(yellowBalance) / 1000;
  const saturationBoost = yellowBalance > 0 ? (yellowBalance / 100) * 0.08 : 0;

  for (let index = 0; index < data.length; index += 4) {
    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];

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

      data[index] = clampColor(saturated.red);
      data[index + 1] = clampColor(saturated.green);
      data[index + 2] = clampColor(saturated.blue);
      continue;
    }

    data[index] = clampColor(red + 255 * strength * 0.35);
    data[index + 1] = clampColor(green + 255 * strength * 0.28);
    data[index + 2] = clampColor(blue - 255 * strength * 0.22);
  }
};

const clampColor = (value: number) => Math.max(0, Math.min(255, value));

const getLuminance = (red: number, green: number, blue: number) =>
  0.299 * red + 0.587 * green + 0.114 * blue;

const boostSaturation = (
  red: number,
  green: number,
  blue: number,
  amount: number
) => {
  const luminance = getLuminance(red, green, blue);

  return {
    red: luminance + (red - luminance) * (1 + amount),
    green: luminance + (green - luminance) * (1 + amount),
    blue: luminance + (blue - luminance) * (1 + amount),
  };
};

const isLikelySkinColor = (red: number, green: number, blue: number) => {
  const maxChannel = Math.max(red, green, blue);
  const minChannel = Math.min(red, green, blue);
  const y = getLuminance(red, green, blue);
  const cb = 128 - 0.168736 * red - 0.331264 * green + 0.5 * blue;
  const cr = 128 + 0.5 * red - 0.418688 * green - 0.081312 * blue;

  return (
    red > 45 &&
    green > 35 &&
    blue > 20 &&
    red > blue &&
    red >= green * 0.92 &&
    maxChannel - minChannel > 12 &&
    y > 55 &&
    cb >= 77 &&
    cb <= 135 &&
    cr >= 132 &&
    cr <= 180
  );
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
