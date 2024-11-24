import { IPhotoConfig } from "@/components/editor/PhotoConfig";
// Removed Jimp import

export interface IPhoto {
  originalData: HTMLCanvasElement; // Add this line
  data: HTMLCanvasElement;
  config: IPhotoConfig;
}
