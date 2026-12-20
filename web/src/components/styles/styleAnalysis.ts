import type { StyleAnalysis } from "@/server/mongodb";

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

export const analyzePixels = (data: Uint8ClampedArray): StyleAnalysis => {
  const luminance: number[] = [];
  const buckets = new Map<string, number>();
  let warmth = 0;
  let saturation = 0;
  let shadows = 0;
  let highlights = 0;
  let count = 0;

  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] < 128) continue;
    const [red, green, blue] = [data[index], data[index + 1], data[index + 2]];
    const light = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
    luminance.push(light);
    warmth += (red - blue) / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    saturation += max ? (max - min) / max : 0;
    if (light < 0.25) shadows++;
    if (light > 0.75) highlights++;
    const key = [red, green, blue].map((channel) => Math.min(255, Math.round(channel / 32) * 32)).join(",");
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
    count++;
  }

  if (!count) throw new Error("This image has no visible pixels.");
  luminance.sort((a, b) => a - b);
  const at = (fraction: number) => luminance[Math.floor((count - 1) * fraction)];
  const palette = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([key]) =>
    `#${key.split(",").map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}`
  );
  while (palette.length < 5) palette.push(palette[palette.length - 1] ?? "#808080");
  return {
    brightness: clamp(luminance.reduce((total, value) => total + value, 0) / count * 100),
    contrast: clamp((at(0.9) - at(0.1)) * 100),
    warmth: clamp(50 + warmth / count * 100),
    saturation: clamp(saturation / count * 100),
    shadows: clamp(shadows / count * 100),
    highlights: clamp(highlights / count * 100),
    palette,
  };
};

export const analyzeCanvas = (canvas: HTMLCanvasElement): StyleAnalysis => {
  const sample = document.createElement("canvas");
  const scale = Math.min(1, 200 / Math.max(canvas.width, canvas.height));
  sample.width = Math.max(1, Math.round(canvas.width * scale));
  sample.height = Math.max(1, Math.round(canvas.height * scale));
  const context = sample.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not analyze this image.");
  context.drawImage(canvas, 0, 0, sample.width, sample.height);
  return analyzePixels(context.getImageData(0, 0, sample.width, sample.height).data);
};

export const combineAnalyses = (items: StyleAnalysis[]): StyleAnalysis => {
  const keys = ["brightness", "contrast", "warmth", "saturation", "shadows", "highlights"] as const;
  const values = Object.fromEntries(keys.map((key) => [key, clamp(items.reduce((sum, item) => sum + item[key], 0) / items.length)]));
  const palette = Array.from({ length: 5 }, (_, index) => items[index % items.length].palette[Math.floor(index / items.length)]);
  return { ...values, palette } as StyleAnalysis;
};

