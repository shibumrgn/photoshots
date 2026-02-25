import { IAppState } from "@/interfaces/IAppState";
import { AppActionTypes } from "../actions/AppActionsTypes";
import { IPhoto } from "@/interfaces/IPhoto";
import { IPhotoConfig } from "@/components/editor/PhotoConfig";
// Removed Jimp import

const InitialAppState: IAppState = {
  currentPhoto: undefined,
  layers: [],
  history: [],
  historyIndex: -1,
};

const updatePhoto = (state: IAppState, action: any): IAppState => ({
  ...state,
  currentPhoto: {
    originalData: action.payload.originalData, // Save original data
    data: action.payload.data,
    config: action.payload.config,
  } as IPhoto,
  history: [],
  historyIndex: -1,
});

const updatePhotoConfig = (state: IAppState, action: any): IAppState => {
  const newConfig: IPhotoConfig = action.payload;
  const currentConfig = state.currentPhoto?.config;
  // Only push a new history entry when the uid changes (i.e. user made a new edit)
  const shouldPushHistory = !currentConfig || currentConfig.uid !== newConfig.uid;
  const newHistory = shouldPushHistory
    ? [...state.history.slice(0, state.historyIndex + 1), newConfig]
    : state.history;
  const newHistoryIndex = shouldPushHistory ? newHistory.length - 1 : state.historyIndex;
  return {
    ...state,
    currentPhoto: {
      ...(state?.currentPhoto as IPhoto),
      config: newConfig,
    },
    history: newHistory,
    historyIndex: newHistoryIndex,
  };
};

const undo = (state: IAppState): IAppState => {
  if (state.historyIndex <= 0) return state;
  const newIndex = state.historyIndex - 1;
  const config = state.history[newIndex];
  return {
    ...state,
    currentPhoto: {
      ...(state?.currentPhoto as IPhoto),
      config,
    },
    historyIndex: newIndex,
  };
};

const redo = (state: IAppState): IAppState => {
  if (state.historyIndex >= state.history.length - 1) return state;
  const newIndex = state.historyIndex + 1;
  const config = state.history[newIndex];
  return {
    ...state,
    currentPhoto: {
      ...(state?.currentPhoto as IPhoto),
      config,
    },
    historyIndex: newIndex,
  };
};

const process = (state: IAppState, action: any): IAppState => {
  switch (action.type) {
    case AppActionTypes.UPDATE_PHOTO:
      return updatePhoto(state, action);
    case AppActionTypes.UPDATE_PHOTO_CONFIG:
      return updatePhotoConfig(state, action);
    case AppActionTypes.UNDO:
      return undo(state);
    case AppActionTypes.REDO:
      return redo(state);
    default:
      return state;
  }
};

export const AppReducer = (state = InitialAppState, action: any): IAppState => {
  const result = process(state, action);
  // saveState(result);
  return result;
};
