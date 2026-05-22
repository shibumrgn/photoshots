import { type PhotoProcessingConfig as IPhotoConfig } from "@/core";

export interface IPhoto {
  originalData: HTMLCanvasElement;
  config: IPhotoConfig;
}
