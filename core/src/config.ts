export interface PhotoProcessingConfig {
  blur?: number;
  brightness?: number;
  contrast?: number;
  greyScale?: boolean;
  rotate?: 90 | 180 | 270 | 360;
  red?: number;
  green?: number;
  blue?: number;
  saturation?: number;
  colorIntensity?: number;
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

export const DEFAULT_PHOTO_CONFIG: PhotoProcessingConfig = {
  brightness: 1,
  contrast: 1,
  blur: 0,
  red: 0,
  green: 0,
  blue: 0,
  saturation: 0,
  colorIntensity: 0,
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
