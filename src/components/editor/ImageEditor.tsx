"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Stage from "./Stage";
import ToolBox from "./ToolBox";
import CustomSpinner from "../custom/CustomSpinner";
import { useAppContext } from "@/contexts/AppContextProvider";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import { DEFAULT_PHOTO_CONFIG, processPhotoConfig } from "./PhotoConfig";

const LOAD_TIMEOUT_MS = 10_000;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;

const ImageEditor = () => {
  const { state, dispatch } = useAppContext();
  const baseUrl = "https://picsum.photos/1080/1920";
  const [imageUrl, setImageUrl] = useState<string>();
  const [zoom, setZoom] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const renderIdRef = useRef(0);
  const currentConfig = state.currentPhoto?.config ?? DEFAULT_PHOTO_CONFIG;
  const hasPhoto = Boolean(state.currentPhoto && imageUrl);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    const timeoutId = window.setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      setIsLoading(false);
      setLoadError(true);
    }, LOAD_TIMEOUT_MS);

    img.onload = () => {
      window.clearTimeout(timeoutId);

      const originalCanvas = document.createElement("canvas");
      const context = originalCanvas.getContext("2d");

      if (!context) {
        setIsLoading(false);
        setLoadError(true);
        return;
      }

      originalCanvas.width = img.width;
      originalCanvas.height = img.height;
      context.drawImage(img, 0, 0);

      dispatch({
        type: AppActionTypes.UPDATE_PHOTO,
        payload: {
          originalData: originalCanvas,
          config: DEFAULT_PHOTO_CONFIG,
        },
      });
      setIsLoading(false);
      setLoadError(false);
    };

    img.onerror = () => {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
      setLoadError(true);
    };

    img.src = baseUrl;

    return () => {
      window.clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
    };
  }, [dispatch]);

  useEffect(() => {
    const currentPhoto = state.currentPhoto;
    if (!currentPhoto) {
      return;
    }

    const renderId = renderIdRef.current + 1;
    renderIdRef.current = renderId;
    let cancelled = false;

    setIsProcessing(true);

    processPhotoConfig(currentPhoto.originalData, currentPhoto.config)
      .then((blob) => {
        if (cancelled || renderId !== renderIdRef.current) {
          return;
        }

        setImageUrl((previousImageUrl) => {
          if (previousImageUrl) {
            URL.revokeObjectURL(previousImageUrl);
          }
          return URL.createObjectURL(blob);
        });
      })
      .catch((error) => {
        if (!cancelled && renderId === renderIdRef.current) {
          console.error(error);
        }
      })
      .finally(() => {
        if (!cancelled && renderId === renderIdRef.current) {
          setIsProcessing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [state.currentPhoto]);

  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  const changeZoom = useCallback((direction: 1 | -1) => {
    setZoom((currentZoom) =>
      Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, currentZoom + direction * ZOOM_STEP))
    );
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1);
  }, []);

  useEffect(() => {
    const handleSystemZoom = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey) {
        return;
      }

      const isZoomIn = event.key === "+" || event.key === "=";
      const isZoomOut = event.key === "-" || event.key === "_";
      const isReset = event.key === "0";

      if (!isZoomIn && !isZoomOut && !isReset) {
        return;
      }

      event.preventDefault();

      if (isReset) {
        resetZoom();
        return;
      }

      changeZoom(isZoomIn ? 1 : -1);
    };

    window.addEventListener("keydown", handleSystemZoom);

    return () => {
      window.removeEventListener("keydown", handleSystemZoom);
    };
  }, [changeZoom, resetZoom]);

  const renderer = useMemo(() => {
    if (loadError) {
      return (
        <div className="rounded-xl border border-red-200 bg-white px-8 py-7 text-center shadow-sm">
          <p className="mb-2 text-sm font-semibold text-slate-950">
            Failed to load image.
          </p>
          <p className="text-xs text-slate-500">
            Please check your connection and refresh the page.
          </p>
        </div>
      );
    }

    if (imageUrl) {
      return (
        <Stage
          imageUrl={imageUrl}
          zoom={zoom}
          onZoomChange={changeZoom}
          isProcessing={isProcessing}
        />
      );
    }

    if (isLoading) {
      return <CustomSpinner />;
    }

    return null;
  }, [changeZoom, imageUrl, isLoading, isProcessing, loadError, zoom]);

  const decreaseZoom = () => {
    changeZoom(-1);
  };

  const increaseZoom = () => {
    changeZoom(1);
  };

  const resetAll = () => {
    resetZoom();
    dispatch({
      type: AppActionTypes.UPDATE_PHOTO_CONFIG,
      payload: { ...DEFAULT_PHOTO_CONFIG },
    });
  };

  const exportImage = () => {
    if (!imageUrl) {
      return;
    }

    const anchor = document.createElement("a");
    anchor.href = imageUrl;
    anchor.download = "photoshots-edit.jpg";
    anchor.click();
  };

  return (
    <div className="flex h-screen min-h-[620px] flex-col overflow-hidden bg-[#f4f5f7] text-slate-900">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white/90 px-4 shadow-sm backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm">
            P
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-4 text-slate-950">
              Photoshots
            </h1>
            <p className="text-xs leading-4 text-slate-500">
              Sample portrait - JPG workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center rounded-md border border-slate-300 bg-white shadow-sm sm:flex">
            <button
              type="button"
              onClick={decreaseZoom}
              disabled={zoom <= MIN_ZOOM}
              className="grid h-8 w-8 place-items-center rounded-l-md text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              aria-label="Zoom out"
              title="Zoom out"
            >
              -
            </button>
            <button
              type="button"
              onClick={resetZoom}
              className="h-8 min-w-[58px] border-x border-slate-200 px-2 text-xs font-semibold tabular-nums text-slate-700 transition hover:bg-slate-50"
              aria-label="Reset zoom"
              title="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={increaseZoom}
              disabled={zoom >= MAX_ZOOM}
              className="grid h-8 w-8 place-items-center rounded-r-md text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              aria-label="Zoom in"
              title="Zoom in"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={resetAll}
            disabled={!state.currentPhoto}
            className="h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Reset All
          </button>
          <button
            type="button"
            onClick={exportImage}
            disabled={!hasPhoto}
            className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            Export JPG
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="h-[320px] min-h-0 w-full shrink-0 border-b border-slate-200 bg-[#fbfbfc] sm:h-[360px] lg:h-auto lg:w-[320px] lg:border-b-0 lg:border-r">
          <ToolBox />
        </aside>

        <main className="flex min-h-0 flex-1 flex-col bg-[#eceff3]">
          <div className="min-h-0 flex-1 overflow-auto p-5 md:p-8">
            <div className="flex min-h-full min-w-max items-center justify-center">
              {renderer}
            </div>
          </div>

          <footer className="flex h-10 shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white/80 px-4 text-xs text-slate-500">
            <span>
              {hasPhoto ? "Ready" : "Loading photo"} - canvas preview
            </span>
            <div className="flex items-center rounded-md border border-slate-300 bg-white shadow-sm sm:hidden">
              <button
                type="button"
                onClick={decreaseZoom}
                disabled={zoom <= MIN_ZOOM}
                className="grid h-7 w-7 place-items-center rounded-l-md text-sm font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-45"
                aria-label="Zoom out"
              >
                -
              </button>
              <button
                type="button"
                onClick={resetZoom}
                className="h-7 min-w-[52px] border-x border-slate-200 px-2 text-xs font-semibold tabular-nums text-slate-700"
                aria-label="Reset zoom"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={increaseZoom}
                disabled={zoom >= MAX_ZOOM}
                className="grid h-7 w-7 place-items-center rounded-r-md text-sm font-semibold text-slate-600 disabled:cursor-not-allowed disabled:opacity-45"
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
            <span className="hidden text-right sm:inline">
              Brightness {currentConfig.brightness ?? 1} / Contrast{" "}
              {currentConfig.contrast ?? 1} / Zoom {Math.round(zoom * 100)}%
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default ImageEditor;
