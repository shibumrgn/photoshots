import { IPhotoConfig } from "@/components/editor/PhotoConfig";
import { IPhoto } from "./IPhoto";
import { ISession } from "./ISession";

export interface IAppState {
    session?: ISession,
    currentPhoto?: IPhoto,
    currentPhotoConfig: IPhotoConfig;
}