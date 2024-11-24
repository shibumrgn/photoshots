import { IAppState } from "@/interfaces/IAppState";
import { AppActionTypes } from "../actions/AppActionsTypes";
import { IPhoto } from "@/interfaces/IPhoto";
// Removed Jimp import

const InitialAppState: IAppState = {
  currentPhoto: undefined,
  layers: [],
};

const updatePhoto = (state: IAppState, action: any): IAppState => ({
  ...state,
  currentPhoto: {
    originalData: action.payload.originalData, // Save original data
    data: action.payload.data,
    config: action.payload.config,
  } as IPhoto,
});

const updatePhotoConfig = (state: IAppState, action: any): IAppState => ({
  ...state,
  currentPhoto: {
    ...(state?.currentPhoto as IPhoto),
    config: action.payload,
  },
});

const process = (state: IAppState, action: any): IAppState => {
  switch (action.type) {
    case AppActionTypes.UPDATE_PHOTO:
      return updatePhoto(state, action);
    case AppActionTypes.UPDATE_PHOTO_CONFIG:
      return updatePhotoConfig(state, action);
    default:
      return state;
  }
};

export const AppReducer = (state = InitialAppState, action: any): IAppState => {
  const result = process(state, action);
  // saveState(result);
  return result;
};
