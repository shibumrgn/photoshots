import { IPhotoConfig } from "@/components/editor/PhotoConfig";

type RawImageOutput =
  | Uint8Array
  | {
      data?: Uint8Array;
      imageData?: Uint8Array;
      pixels?: Uint8Array;
      width?: number;
      height?: number;
    };

const clampByte = (value: number) => Math.max(0, Math.min(255, value));

const getNumericMetadataValue = (
  metadata: Record<string, unknown>,
  keys: string[]
) => {
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      return value;
    }
  }

  const sizes = metadata.sizes;
  if (sizes && typeof sizes === "object") {
    for (const key of keys) {
      const value = (sizes as Record<string, unknown>)[key];
      if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        return value;
      }
    }
  }

  return 0;
};

const getRawImageData = (output: RawImageOutput) => {
  if (output instanceof Uint8Array) {
    return output;
  }

  return output.data ?? output.imageData ?? output.pixels;
};

const applyRawColorControls = (
  imageData: ImageData,
  temperature: number,
  tint: number
) => {
  const temp = Math.max(-100, Math.min(100, temperature)) / 100;
  const tintAmount = Math.max(-100, Math.min(100, tint)) / 100;
  const redMultiplier = 1 + temp * 0.18 + tintAmount * 0.05;
  const greenMultiplier = 1 - tintAmount * 0.18;
  const blueMultiplier = 1 - temp * 0.18 + tintAmount * 0.05;
  const data = imageData.data;

  for (let index = 0; index < data.length; index += 4) {
    data[index] = clampByte(data[index] * redMultiplier);
    data[index + 1] = clampByte(data[index + 1] * greenMultiplier);
    data[index + 2] = clampByte(data[index + 2] * blueMultiplier);
  }
};

export const decodeArwToCanvas = async (
  rawBytes: Uint8Array,
  config: IPhotoConfig
) => {
  const { default: LibRaw } = await import("libraw-wasm");
  const raw = new LibRaw();
  const exposure = Math.max(-2, Math.min(2, config.rawExposure ?? 0));

  await raw.open(new Uint8Array(rawBytes), {
    expCorrec: true,
    expShift: Math.pow(2, exposure),
    expPreser: 0.5,
    useCameraWb: Boolean(config.rawUseCameraWhiteBalance),
    useAutoWb: !config.rawUseCameraWhiteBalance,
    outputColor: 1,
    outputBps: 8,
    userQual: 3,
  });

  const metadata = await raw.metadata(true).catch(() => ({}));
  const output = await raw.imageData();
  const data = getRawImageData(output);

  if (!data) {
    throw new Error("RAW decoder returned no image data.");
  }

  const outputObject = output instanceof Uint8Array ? undefined : output;
  const width =
    outputObject?.width ??
    getNumericMetadataValue(metadata, [
      "width",
      "iwidth",
      "image_width",
      "raw_width",
    ]);
  const height =
    outputObject?.height ??
    getNumericMetadataValue(metadata, [
      "height",
      "iheight",
      "image_height",
      "raw_height",
    ]);

  if (!width || !height) {
    throw new Error("RAW decoder returned image data without dimensions.");
  }

  const pixelCount = width * height;
  const channels = Math.round(data.length / pixelCount);

  if (channels < 3) {
    throw new Error("RAW decoder returned an unsupported pixel format.");
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Failed to create RAW canvas.");
  }

  canvas.width = width;
  canvas.height = height;

  const imageData = context.createImageData(width, height);
  const rgba = imageData.data;

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const sourceIndex = pixel * channels;
    const targetIndex = pixel * 4;
    rgba[targetIndex] = data[sourceIndex];
    rgba[targetIndex + 1] = data[sourceIndex + 1];
    rgba[targetIndex + 2] = data[sourceIndex + 2];
    rgba[targetIndex + 3] = channels >= 4 ? data[sourceIndex + 3] : 255;
  }

  applyRawColorControls(
    imageData,
    config.rawTemperature ?? 0,
    config.rawTint ?? 0
  );
  context.putImageData(imageData, 0, 0);

  return canvas;
};
