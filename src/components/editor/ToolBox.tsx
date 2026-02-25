"use client";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAppContext } from "@/contexts/AppContextProvider";
import { IPhotoConfig } from "./PhotoConfig";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import BrightnessSlider from "./toolboxContents/adjust/BrightnessSlider";
import ContrastSlider from "./toolboxContents/adjust/ContrastSlider";
import SaturationSlider from "./toolboxContents/adjust/SaturationSlider";
import BlurSlider from "./toolboxContents/adjust/BlurSlider";
import RedSlider from "./toolboxContents/adjust/RedSlider";
import GreenSlider from "./toolboxContents/adjust/GreenSlider";
import BlueSlider from "./toolboxContents/adjust/BlueSlider";
import { v4 } from "uuid";

interface IToolBoxProps {
  onUpload: () => void;
  currentImageUrl?: string;
}

const ToolBox = ({ onUpload, currentImageUrl }: IToolBoxProps) => {
  const { state, dispatch } = useAppContext();
  const [photoConfig, setPhotoConfig] = useState<IPhotoConfig | undefined>(
    state.currentPhoto?.config
  );

  const canUndo = state.historyIndex > 0;
  const canRedo = state.historyIndex < state.history.length - 1;

  const updatePhotoConfig = useCallback(
    (config: IPhotoConfig) => {
      dispatch({
        type: AppActionTypes.UPDATE_PHOTO_CONFIG,
        payload: config,
      });
    },
    [dispatch]
  );

  // Debounce config updates (1 s interval)
  useEffect(() => {
    if (!photoConfig) return;
    const timer = setInterval(() => updatePhotoConfig(photoConfig), 1000);
    return () => {
      clearInterval(timer);
    };
  }, [updatePhotoConfig, photoConfig]);

  const handleUndo = useCallback(() => {
    dispatch({ type: AppActionTypes.UNDO, payload: null });
  }, [dispatch]);

  const handleRedo = useCallback(() => {
    dispatch({ type: AppActionTypes.REDO, payload: null });
  }, [dispatch]);

  const handleRotateCW = useCallback(() => {
    const current = state.currentPhoto?.config?.rotate ?? 0;
    const newRotation = ((current + 90) % 360) as number;
    const newConfig: IPhotoConfig = {
      ...(state.currentPhoto?.config ?? {}),
      uid: v4(),
      rotate: newRotation,
    };
    setPhotoConfig(newConfig);
    dispatch({ type: AppActionTypes.UPDATE_PHOTO_CONFIG, payload: newConfig });
  }, [state.currentPhoto?.config, dispatch]);

  const handleRotateCCW = useCallback(() => {
    const current = state.currentPhoto?.config?.rotate ?? 0;
    const newRotation = ((current - 90 + 360) % 360) as number;
    const newConfig: IPhotoConfig = {
      ...(state.currentPhoto?.config ?? {}),
      uid: v4(),
      rotate: newRotation,
    };
    setPhotoConfig(newConfig);
    dispatch({ type: AppActionTypes.UPDATE_PHOTO_CONFIG, payload: newConfig });
  }, [state.currentPhoto?.config, dispatch]);

  const handleExport = useCallback(
    (format: "png" | "jpeg") => {
      const canvas = state.currentPhoto?.data;
      if (!canvas) return;
      const mimeType = format === "png" ? "image/png" : "image/jpeg";
      const dataUrl = canvas.toDataURL(mimeType, 0.95);
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `photoshots-export.${format}`;
      link.click();
    },
    [state.currentPhoto?.data]
  );

  const hasImage = !!state.currentPhoto;

  return (
    <div className="h-full bg-gray-900 flex flex-col text-white overflow-hidden">
      {/* App title */}
      <div className="px-4 py-3 border-b border-gray-700 flex-shrink-0">
        <h1 className="text-base font-semibold tracking-wide">Photoshots</h1>
        <p className="text-xs text-gray-400">Browser image editor</p>
      </div>

      {/* Open image */}
      <div className="px-4 py-3 border-b border-gray-700 flex-shrink-0">
        <button
          onClick={onUpload}
          className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white py-2 px-3 rounded text-sm font-medium transition-colors"
        >
          📁 Open Image
        </button>
      </div>

      {/* Undo / Redo */}
      <div className="px-4 py-2 border-b border-gray-700 flex gap-2 flex-shrink-0">
        <button
          onClick={handleUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed py-1.5 rounded text-sm transition-colors"
        >
          ↩ Undo
        </button>
        <button
          onClick={handleRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed py-1.5 rounded text-sm transition-colors"
        >
          ↪ Redo
        </button>
      </div>

      {/* Rotate */}
      <div className="px-4 py-2 border-b border-gray-700 flex-shrink-0">
        <p className="text-xs text-gray-400 mb-2">Rotate</p>
        <div className="flex gap-2">
          <button
            onClick={handleRotateCCW}
            disabled={!hasImage}
            className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed py-1.5 rounded text-sm transition-colors"
          >
            ↺ CCW
          </button>
          <button
            onClick={handleRotateCW}
            disabled={!hasImage}
            className="flex-1 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed py-1.5 rounded text-sm transition-colors"
          >
            ↻ CW
          </button>
        </div>
      </div>

      {/* Adjustment sliders */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-2 py-2">
          <p className="text-xs text-gray-400 px-2 mb-1">Adjustments</p>
          <BrightnessSlider onConfigUpdate={setPhotoConfig} />
          <ContrastSlider onConfigUpdate={setPhotoConfig} />
          <SaturationSlider onConfigUpdate={setPhotoConfig} />
          <BlurSlider onConfigUpdate={setPhotoConfig} />
          <p className="text-xs text-gray-400 px-2 mt-2 mb-1">Color Channels</p>
          <RedSlider onConfigUpdate={setPhotoConfig} />
          <GreenSlider onConfigUpdate={setPhotoConfig} />
          <BlueSlider onConfigUpdate={setPhotoConfig} />
        </div>
      </div>

      {/* Export */}
      <div className="px-4 py-3 border-t border-gray-700 flex-shrink-0">
        <p className="text-xs text-gray-400 mb-2">Export</p>
        <div className="flex gap-2">
          <button
            onClick={() => handleExport("png")}
            disabled={!hasImage}
            className="flex-1 bg-green-700 hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2 px-2 rounded text-xs font-medium transition-colors"
          >
            ↓ PNG
          </button>
          <button
            onClick={() => handleExport("jpeg")}
            disabled={!hasImage}
            className="flex-1 bg-green-800 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2 px-2 rounded text-xs font-medium transition-colors"
          >
            ↓ JPEG
          </button>
        </div>
      </div>
    </div>
  );
};

export default ToolBox;
