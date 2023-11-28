import { IPhotoConfig } from "@/components/editor/PhotoConfig";
import Jimp from "jimp";

export interface IPhoto {
    data: Jimp;
    config: IPhotoConfig;
}