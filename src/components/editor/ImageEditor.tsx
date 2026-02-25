"use client";
import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Stage from "./Stage";
import ToolBox from "./ToolBox";
import CustomSpinner from "../custom/CustomSpinner";
import { useAppContext } from "@/contexts/AppContextProvider";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import { processPhotoConfig } from "./PhotoConfig";

const ImageEditor = () => {
  const { state, dispatch } = useAppContext();
  const [imageUrl, setImageUrl] = useState<string>();
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load an image File/Blob into the editor canvas
  const loadImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const src = e.target?.result as string;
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
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    },
    [dispatch]
  );

  const triggerFileInput = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) loadImageFile(file);
      // Reset so the same file can be re-selected
      e.target.value = "";
    },
    [loadImageFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) loadImageFile(file);
    },
    [loadImageFile]
  );

  // Process photo when config changes
  const processPhoto = useCallback(async () => {
    if (state?.currentPhoto?.originalData) {
      setIsProcessing(true);
      const originalCanvas = state.currentPhoto.originalData;
      const canvasCopy = document.createElement("canvas");
      canvasCopy.width = originalCanvas.width;
      canvasCopy.height = originalCanvas.height;
      const ctxCopy = canvasCopy.getContext("2d");
      if (ctxCopy) {
        ctxCopy.drawImage(originalCanvas, 0, 0);
      }

      try {
        const processedCanvas = state?.currentPhoto?.config
          ? await processPhotoConfig(canvasCopy, state.currentPhoto.config)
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
      } finally {
        setIsProcessing(false);
      }
    }
  }, [state.currentPhoto, dispatch]);

  useEffect(() => {
    processPhoto();
  }, [processPhoto]);

  // Keyboard shortcuts: Ctrl+Z = undo, Ctrl+Y / Ctrl+Shift+Z = redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "z" && !e.shiftKey) {
          e.preventDefault();
          dispatch({ type: AppActionTypes.UNDO, payload: null });
        } else if (e.key === "y" || (e.key === "z" && e.shiftKey)) {
          e.preventDefault();
          dispatch({ type: AppActionTypes.REDO, payload: null });
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch]);

  const uploadArea = useMemo(
    () => (
      <div
        className="w-full h-full flex flex-col items-center justify-center border-2 border-dashed border-gray-500 cursor-pointer hover:border-gray-300 transition-colors"
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={triggerFileInput}
      >
        <svg
          className="w-16 h-16 text-gray-500 mb-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <p className="text-white text-lg mb-2">Open an image to get started</p>
        <p className="text-gray-400 text-sm">
          Click here or drag &amp; drop an image file
        </p>
        <p className="text-gray-500 text-xs mt-1">
          Supports JPG, PNG, GIF, WebP and more
        </p>
      </div>
    ),
    [handleDrop, triggerFileInput]
  );

  const renderer = useMemo(() => {
    if (!state.currentPhoto) {
      return uploadArea;
    }
    if (isProcessing) {
      return <CustomSpinner />;
    }
    if (imageUrl) {
      return <Stage imageUrl={imageUrl} />;
    }
    return <CustomSpinner />;
  }, [state.currentPhoto, imageUrl, isProcessing, uploadArea]);

  return (
    <div className="h-screen">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="flex h-full">
        <div className="basis-3/12" style={{ minWidth: 220, maxWidth: 300 }}>
          <ToolBox onUpload={triggerFileInput} currentImageUrl={imageUrl} />
        </div>
        <div className="basis-9/12 h-full flex items-center justify-center bg-black">
          {renderer}
        </div>
      </div>
    </div>
  );
};

export default ImageEditor;
