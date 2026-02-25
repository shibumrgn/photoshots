"use client";
import React, { useEffect, useState, useCallback, useMemo } from "react";
import Stage from "./Stage";
import ToolBox from "./ToolBox";
import CustomSpinner from "../custom/CustomSpinner";
import { useAppContext } from "@/contexts/AppContextProvider";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import { processPhotoConfig } from "./PhotoConfig";
// Removed CustomJimp and Jimp imports

const LOAD_TIMEOUT_MS = 10_000;

const ImageEditor = () => {
  const { state, dispatch } = useAppContext();
  const baseUrl = "https://picsum.photos/1080/1920";
  const [imageUrl, setImageUrl] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Fetch and update photo
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "Anonymous"; // Allow cross-origin requests

    const timeoutId = setTimeout(() => {
      console.debug("[ImageEditor] Image load timed out after", LOAD_TIMEOUT_MS, "ms — marking error");
      img.onload = null;
      img.onerror = null;
      setIsLoading(false);
      setLoadError(true);
    }, LOAD_TIMEOUT_MS);

    img.onload = () => {
      console.debug("[ImageEditor] img.onload fired for", baseUrl);
      clearTimeout(timeoutId);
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
            originalData: originalCanvas, // Save original data
            data: dataCanvas,
            config: {},
          },
        });
      }
      setIsLoading(false);
    };

    img.onerror = () => {
      console.debug("[ImageEditor] img.onerror fired for", baseUrl);
      clearTimeout(timeoutId);
      setIsLoading(false);
      setLoadError(true);
    };

    img.src = baseUrl;

    return () => {
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
    };
  }, [dispatch]);

  // Process photo and set image URL
  const processPhoto = useCallback(async () => {
    console.log("Processing photo...", state?.currentPhoto?.config);
    if (state?.currentPhoto?.originalData) {
      // Create a copy of the original canvas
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

        // Update the data property in the state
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
  }, [
    state.currentPhoto,
    dispatch,
  ]);

  useEffect(() => {
    processPhoto();
  }, [processPhoto]);

  // Memoized renderer
  const renderer = useMemo(() => {
    if (loadError) {
      return (
        <div className="text-white text-center p-8">
          <p className="text-lg mb-2">Failed to load image.</p>
          <p className="text-sm text-gray-400">Please check your connection and refresh the page.</p>
        </div>
      );
    }
    if (imageUrl) {
      return <Stage imageUrl={imageUrl} />;
    }
    if (isLoading) {
      return <CustomSpinner />;
    }
    return null;
  }, [imageUrl, isLoading, loadError]);

  return (
    <div className="h-screen">
      <div className="flex h-full">
        <div className="basis-3/12">
          <ToolBox />
        </div>
        <div className="basis-9/12 h-full flex items-center justify-center bg-black">
          {renderer}
        </div>
      </div>
    </div>
  );
};

export default ImageEditor;
