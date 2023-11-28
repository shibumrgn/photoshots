import { IAppState } from "@/interfaces/IAppState";
import { AppActionTypes } from "../actions/AppActionsTypes";
import { IPhoto } from "@/interfaces/IPhoto";
import Jimp from "jimp";

const InitialAppState: IAppState = {
    currentPhoto: undefined,
    layers: []
}

export const AppReducer = (state = InitialAppState, action: any): IAppState => {
    const process = (state: IAppState, action: any): IAppState => {
        switch (action.type) {
            case AppActionTypes.UPDATE_PHOTO: {
                return {
                    ...state,
                    currentPhoto: {
                        data: action.payload
                    } as IPhoto
                }
            }
            case AppActionTypes.UPDATE_PHOTO_CONFIG: {
                return {
                    ...state,
                    currentPhoto: {
                        ...state?.currentPhoto as IPhoto,
                        config: action.payload
                    }
                    // currentPhotoConfig: action.payload
                }
            }
            default:
                return state;
        }
    }
    const result = process(state, action);
    // saveState(result);
    return result;
}