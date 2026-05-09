import { IPhotoConfig } from "@/components/editor/PhotoConfig";

export interface IPhoto {
  originalData: HTMLCanvasElement;
  config: IPhotoConfig;
}
