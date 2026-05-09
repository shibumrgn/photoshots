import { IAppState } from "@/interfaces/IAppState";
import { AppActionTypes } from "../actions/AppActionsTypes";
import { IPhoto } from "@/interfaces/IPhoto";
import { type PhotoProcessingConfig as IPhotoConfig } from "@photoshots/core";

export type AppAction =
  | {
      type: typeof AppActionTypes.UPDATE_PHOTO;
      payload: IPhoto;
    }
  | {
      type: typeof AppActionTypes.UPDATE_PHOTO_CONFIG;
      payload: IPhotoConfig;
    };

const updatePhoto = (state: IAppState, photo: IPhoto): IAppState => ({
  ...state,
  currentPhoto: photo,
});

const updatePhotoConfig = (
  state: IAppState,
  config: IPhotoConfig
): IAppState => ({
  ...state,
  currentPhoto:
    state.currentPhoto && state.currentPhoto.config !== config
      ? {
          ...state.currentPhoto,
          config,
        }
      : state.currentPhoto,
});

export const AppReducer = (
  state: IAppState,
  action: AppAction
): IAppState => {
  switch (action.type) {
    case AppActionTypes.UPDATE_PHOTO:
      return updatePhoto(state, action.payload);
    case AppActionTypes.UPDATE_PHOTO_CONFIG:
      return updatePhotoConfig(state, action.payload);
    default:
      return state;
  }
};
