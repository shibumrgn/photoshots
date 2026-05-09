import { type PhotoProcessingConfig as IPhotoConfig } from "@photoshots/core";

export interface IPhoto {
  originalData: HTMLCanvasElement;
  config: IPhotoConfig;
}
