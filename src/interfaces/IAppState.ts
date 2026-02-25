import { IPhotoConfig } from "@/components/editor/PhotoConfig";
import { IPhoto } from "./IPhoto";

export interface IAppState {
    currentPhoto?: IPhoto,
    // currentPhotoConfig: IPhotoConfig;
    layers?: IPhoto[]
    history: IPhotoConfig[];
    historyIndex: number;
}