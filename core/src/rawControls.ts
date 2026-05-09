import { DEFAULT_PHOTO_CONFIG, PhotoProcessingConfig } from "./config.js";

export const getRawDecodeKey = (config: PhotoProcessingConfig) =>
  [
    config.rawExposure ?? DEFAULT_PHOTO_CONFIG.rawExposure,
    config.rawUseCameraWhiteBalance ??
      DEFAULT_PHOTO_CONFIG.rawUseCameraWhiteBalance,
    config.rawTemperature ?? DEFAULT_PHOTO_CONFIG.rawTemperature,
    config.rawTint ?? DEFAULT_PHOTO_CONFIG.rawTint,
  ].join("|");

export const applyRawColorControls = (
  imageData: Uint8ClampedArray,
  temperature: number,
  tint: number
) => {
  const temp = Math.max(-100, Math.min(100, temperature)) / 100;
  const tintAmount = Math.max(-100, Math.min(100, tint)) / 100;
  const redMultiplier = 1 + temp * 0.18 + tintAmount * 0.05;
  const greenMultiplier = 1 - tintAmount * 0.18;
  const blueMultiplier = 1 - temp * 0.18 + tintAmount * 0.05;

  for (let index = 0; index < imageData.length; index += 4) {
    imageData[index] = clampByte(imageData[index] * redMultiplier);
    imageData[index + 1] = clampByte(imageData[index + 1] * greenMultiplier);
    imageData[index + 2] = clampByte(imageData[index + 2] * blueMultiplier);
  }
};

const clampByte = (value: number) => Math.max(0, Math.min(255, value));
