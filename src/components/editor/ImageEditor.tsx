"use client";
import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Stage from "./Stage";
import ToolBox from "./ToolBox";
import CustomSpinner from "../custom/CustomSpinner";
import { useAppContext } from "@/contexts/AppContextProvider";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import { processPhotoConfig } from "./PhotoConfig";

const SAMPLE_IMAGE_URL = "/sample.png";

const ImageEditor = () => {
  const { state, dispatch } = useAppContext();
  const [imageUrl, setImageUrl] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadImageFromSrc = useCallback((src: string) => {
    setIsLoading(true);
    const img = new Image();

    img.onload = () => {
      const originalCanvas = document.createElement("canvas");
      const dataCanvas = document.createElement("canvas");
      const ctxOriginal = originalCanvas.getContext("2d");
      const ctxData = dataCanvas.getContext("2d");
      if (ctxOriginal && ctxData) {
        originalCanvas.width = img.width;
        originalCanvas.height = img.height;
        dataCanvas.width = img.width;
        dataCanvas.height = img.height;
        ctxOriginal.drawImage(img, 0, 0);
        ctxData.drawImage(img, 0, 0);
        dispatch({
          type: AppActionTypes.UPDATE_PHOTO,
          payload: {
            originalData: originalCanvas,
            data: dataCanvas,
            config: {},
          },
        });
      }
      setIsLoading(false);
    };

    img.onerror = () => {
      setIsLoading(false);
    };

    img.src = src;
  }, [dispatch]);

  // Load local sample image on mount
  useEffect(() => {
    loadImageFromSrc(SAMPLE_IMAGE_URL);
  }, [loadImageFromSrc]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    loadImageFromSrc(objectUrl);
  }, [loadImageFromSrc]);

  // Process photo and set image URL
  const processPhoto = useCallback(async () => {
    if (state?.currentPhoto?.originalData) {
      const originalCanvas = state?.currentPhoto?.originalData;
      const canvasCopy = document.createElement("canvas");
      canvasCopy.width = originalCanvas.width;
      canvasCopy.height = originalCanvas.height;
      const ctxCopy = canvasCopy.getContext("2d");
      if (ctxCopy) {
        ctxCopy.drawImage(originalCanvas, 0, 0);
      }

      try {
        const processedCanvas = state?.currentPhoto?.config
          ? await processPhotoConfig(canvasCopy, state?.currentPhoto?.config)
          : canvasCopy;

        dispatch({
          type: AppActionTypes.UPDATE_PHOTO,
          payload: {
            ...state.currentPhoto,
            data: processedCanvas,
          },
        });

        setImageUrl(processedCanvas.toDataURL("image/jpeg"));
      } catch (error) {
        console.error("Error processing photo:", error);
      }
    }
  }, [state.currentPhoto, dispatch]);

  useEffect(() => {
    processPhoto();
  }, [processPhoto]);

  const renderer = useMemo(() => {
    if (imageUrl) {
      return <Stage imageUrl={imageUrl} />;
    }
    if (isLoading) {
      return <CustomSpinner />;
    }
    return null;
  }, [imageUrl, isLoading]);

  return (
    <div className="h-screen">
      <div className="flex h-full">
        <div className="basis-3/12">
          <ToolBox />
        </div>
        <div className="basis-9/12 h-full flex flex-col items-center justify-center bg-black">
          <div className="w-full flex justify-end p-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
              data-testid="file-input"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="text-sm text-white bg-gray-700 hover:bg-gray-600 px-3 py-1 rounded"
            >
              Upload Image
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center w-full">
            {renderer}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageEditor;
