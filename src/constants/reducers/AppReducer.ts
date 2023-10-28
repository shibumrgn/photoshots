import { IAppState } from "@/interfaces/IAppState";
import { AppActionTypes } from "../actions/AppActionsTypes";
import { saveState } from "../InitialAppState";
import { IPhoto } from "@/interfaces/IPhoto";

const InitialAppState: IAppState = {
    currentPhotoConfig: {}
}

export const AppReducer = (state = InitialAppState, action: any): IAppState => {
    const process = (state: IAppState, action: any): IAppState => {
        switch (action.type) {
            case AppActionTypes.SET_SESSION_USER: {
                return {
                    ...state,
                    session: {
                        ...state.session,
                        user: action.payload
                    }
                };
            }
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
                    currentPhotoConfig: action.payload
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