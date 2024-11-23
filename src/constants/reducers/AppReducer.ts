import { IAppState } from "@/interfaces/IAppState";
import { AppActionTypes } from "../actions/AppActionsTypes";
import { IPhoto } from "@/interfaces/IPhoto";
import Jimp from "jimp";

const InitialAppState: IAppState = {
  currentPhoto: undefined,
  layers: [],
};

const updatePhoto = (state: IAppState, action: any): IAppState => ({
  ...state,
  currentPhoto: {
    data: action.payload,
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
