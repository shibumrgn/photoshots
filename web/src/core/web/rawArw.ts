import { PhotoProcessingConfig } from "../config";
import { applyRawColorControls } from "../rawControls";

type RawImageOutput =
  | Uint8Array
  | {
      data?: Uint8Array;
      imageData?: Uint8Array;
      pixels?: Uint8Array;
      width?: number;
      height?: number;
    };

export type DecodedRawImage = {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
};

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

export const decodeArwToRgba = async (
  rawBytes: Uint8Array,
  config: PhotoProcessingConfig
): Promise<DecodedRawImage> => {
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

  const rgba = new Uint8ClampedArray(pixelCount * 4);

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const sourceIndex = pixel * channels;
    const targetIndex = pixel * 4;
    rgba[targetIndex] = data[sourceIndex];
    rgba[targetIndex + 1] = data[sourceIndex + 1];
    rgba[targetIndex + 2] = data[sourceIndex + 2];
    rgba[targetIndex + 3] = channels >= 4 ? data[sourceIndex + 3] : 255;
  }

  applyRawColorControls(
    rgba,
    config.rawTemperature ?? 0,
    config.rawTint ?? 0
  );

  return {
    data: rgba,
    width,
    height,
  };
};

export const decodedRawImageToCanvas = (decoded: DecodedRawImage) => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Failed to create RAW canvas.");
  }

  canvas.width = decoded.width;
  canvas.height = decoded.height;
  context.putImageData(
    new ImageData(decoded.data, decoded.width, decoded.height),
    0,
    0
  );

  return canvas;
};

export const decodeArwToCanvas = async (
  rawBytes: Uint8Array,
  config: PhotoProcessingConfig
) => decodedRawImageToCanvas(await decodeArwToRgba(rawBytes, config));
