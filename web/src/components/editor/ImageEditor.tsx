"use client";
import React, {
  ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Stage from "./Stage";
import ToolBox from "./ToolBox";
import CustomSpinner from "../custom/CustomSpinner";
import AuthStatus from "../auth/AuthStatus";
import { useAppContext } from "@/contexts/AppContextProvider";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import {
  DEFAULT_PHOTO_CONFIG,
  IMAGE_FILE_ACCEPT,
  getRawDecodeKey,
  isLikelyArwFile,
  isLikelyHeicFile,
  isUnsupportedRawFile,
  type PhotoProcessingConfig as IPhotoConfig,
} from "@/core";
import {
  convertHeicBlobToPng,
  decodeArwToCanvas,
  processPhotoConfig,
} from "@/core/web";

const LOAD_TIMEOUT_MS = 10_000;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;
const HEIC_CONVERSION_MESSAGES = [
  "Reading HEIC image...",
  "Converting high-quality preview...",
  "Preparing the editor canvas...",
  "Keeping everything local in your browser...",
  "Almost ready...",
];
const RAW_DECODE_MESSAGES = [
  "Reading Sony ARW file...",
  "Loading RAW decoder...",
  "Developing RAW preview...",
  "Applying RAW controls...",
  "Preparing the editor canvas...",
];
type HeicConversionState = {
  isActive: boolean;
  message: string;
  progress?: number;
};

type RawDecodeState = {
  isActive: boolean;
  message: string;
};

type RawSourceState = {
  fileName: string;
  bytes: Uint8Array;
};

const ImageEditor = () => {
  const { state, dispatch } = useAppContext();
  const baseUrl = "https://picsum.photos/1080/1920";
  const [imageUrl, setImageUrl] = useState<string>();
  const [sourceLabel, setSourceLabel] = useState("No image selected");
  const [originalImageUrl, setOriginalImageUrl] = useState<string>();
  const [isComparingOriginal, setIsComparingOriginal] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadErrorMessage, setLoadErrorMessage] = useState(
    "Please check your connection and refresh the page."
  );
  const [heicConversion, setHeicConversion] =
    useState<HeicConversionState | null>(null);
  const [rawDecode, setRawDecode] = useState<RawDecodeState | null>(null);
  const [rawSource, setRawSource] = useState<RawSourceState | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadIdRef = useRef(0);
  const renderIdRef = useRef(0);
  const renderAbortControllerRef = useRef<AbortController | null>(null);
  const originalImageUrlRef = useRef<string | undefined>(undefined);
  const lastRawDecodeKeyRef = useRef("");
  const currentConfig = state.currentPhoto?.config ?? DEFAULT_PHOTO_CONFIG;
  const hasPhoto = Boolean(state.currentPhoto && imageUrl);
  const isFileDecoding = Boolean(heicConversion?.isActive || rawDecode?.isActive);
  const canCompare = Boolean(
    hasPhoto && originalImageUrl && imageUrl && !isFileDecoding && !isLoading
  );
  const displayedImageUrl =
    isComparingOriginal && originalImageUrl ? originalImageUrl : imageUrl;
  const currentRawDecodeKey =
    currentConfig.rawSourceType === "arw" ? getRawDecodeKey(currentConfig) : "";

  const loadImage = useCallback(
    (sourceUrl: string, label: string, onComplete?: () => void) => {
      const loadId = loadIdRef.current + 1;
      loadIdRef.current = loadId;
      setIsLoading(true);
      setLoadError(false);
      setLoadErrorMessage("Please check your connection and refresh the page.");
      setSourceLabel(label);

      const img = new Image();
      img.crossOrigin = "anonymous";

      const timeoutId = window.setTimeout(() => {
        if (loadId !== loadIdRef.current) {
          return;
        }

        img.onload = null;
        img.onerror = null;
        setIsLoading(false);
        setLoadError(true);
        onComplete?.();
      }, LOAD_TIMEOUT_MS);

      img.onload = () => {
        if (loadId !== loadIdRef.current) {
          window.clearTimeout(timeoutId);
          onComplete?.();
          return;
        }

        window.clearTimeout(timeoutId);

        const originalCanvas = document.createElement("canvas");
        const context = originalCanvas.getContext("2d");

        if (!context) {
          setIsLoading(false);
          setLoadError(true);
          onComplete?.();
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
        setRawSource(null);
        lastRawDecodeKeyRef.current = "";
        setIsLoading(false);
        setLoadError(false);
        onComplete?.();
      };

      img.onerror = () => {
        if (loadId !== loadIdRef.current) {
          return;
        }

        window.clearTimeout(timeoutId);
        setIsLoading(false);
        setLoadError(true);
        onComplete?.();
      };

      img.src = sourceUrl;
    },
    [dispatch]
  );

  const loadCanvas = useCallback(
    (originalCanvas: HTMLCanvasElement, label: string, config: IPhotoConfig) => {
      loadIdRef.current += 1;
      setIsLoading(false);
      setLoadError(false);
      setLoadErrorMessage("Please check your connection and refresh the page.");
      setSourceLabel(label);
      dispatch({
        type: AppActionTypes.UPDATE_PHOTO,
        payload: {
          originalData: originalCanvas,
          config,
        },
      });
    },
    [dispatch]
  );

  const loadTestImage = () => {
    if (isFileDecoding) {
      return;
    }

    loadImage(baseUrl, "Test image");
  };

  const chooseLocalImage = () => {
    if (isFileDecoding) {
      return;
    }

    fileInputRef.current?.click();
  };

  const loadLocalImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (isUnsupportedRawFile(file)) {
      setLoadError(true);
      setLoadErrorMessage(
        "This RAW format is not supported yet. Please choose a Sony .ARW file."
      );
      setSourceLabel(file.name);
      return;
    }

    if (isLikelyArwFile(file)) {
      try {
        setIsLoading(true);
        setLoadError(false);
        setLoadErrorMessage("");
        setSourceLabel(file.name);
        setRawDecode({
          isActive: true,
          message: "Reading Sony ARW file...",
        });

        const bytes = new Uint8Array(await file.arrayBuffer());
        const rawConfig: IPhotoConfig = {
          ...DEFAULT_PHOTO_CONFIG,
          rawSourceType: "arw",
        };
        const rawDecodeKey = getRawDecodeKey(rawConfig);

        setRawSource({ fileName: file.name, bytes });
        setRawDecode({
          isActive: true,
          message: "Developing RAW preview...",
        });

        const canvas = await decodeArwToCanvas(bytes, rawConfig);
        lastRawDecodeKeyRef.current = rawDecodeKey;
        loadCanvas(canvas, file.name, rawConfig);
        setRawDecode(null);
      } catch (error) {
        console.error(error);
        setIsLoading(false);
        setLoadError(true);
        setLoadErrorMessage(
          "We could not decode this Sony ARW file in the browser. Please try another ARW file."
        );
        setRawDecode(null);
        setRawSource(null);
        lastRawDecodeKeyRef.current = "";
      }

      return;
    }

    if (isLikelyHeicFile(file)) {
      try {
        setIsLoading(true);
        setLoadError(false);
        setLoadErrorMessage("");
        setSourceLabel(file.name);
        setHeicConversion({
          isActive: true,
          message: "Reading HEIC image...",
        });

        setHeicConversion({
          isActive: true,
          message: "Converting high-quality preview...",
        });

        const pngBlob = await convertHeicBlobToPng(file);

        setHeicConversion({
          isActive: true,
          message: "Almost ready...",
        });

        const objectUrl = URL.createObjectURL(pngBlob);
        loadImage(objectUrl, file.name, () => {
          URL.revokeObjectURL(objectUrl);
          setHeicConversion(null);
        });
      } catch (error) {
        console.error(error);
        setIsLoading(false);
        setLoadError(true);
        setLoadErrorMessage(
          "We could not convert this HEIC image. Please try another HEIC file or export it as PNG from your device."
        );
        setHeicConversion(null);
      }

      return;
    }

    const objectUrl = URL.createObjectURL(file);
    loadImage(objectUrl, file.name, () => URL.revokeObjectURL(objectUrl));
  };

  useEffect(() => {
    const currentPhoto = state.currentPhoto;
    if (!currentPhoto) {
      return;
    }

    const renderId = renderIdRef.current + 1;
    renderIdRef.current = renderId;
    renderAbortControllerRef.current?.abort();
    const abortController = new AbortController();
    renderAbortControllerRef.current = abortController;
    let cancelled = false;

    setIsProcessing(true);

    processPhotoConfig(currentPhoto.originalData, currentPhoto.config, {
      signal: abortController.signal,
    })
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
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        if (!cancelled && renderId === renderIdRef.current) {
          console.error(error);
        }
      })
      .finally(() => {
        if (renderAbortControllerRef.current === abortController) {
          renderAbortControllerRef.current = null;
        }

        if (!cancelled && renderId === renderIdRef.current) {
          setIsProcessing(false);
        }
      });

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [state.currentPhoto]);

  useEffect(() => {
    let cancelled = false;
    const originalCanvas = state.currentPhoto?.originalData;

    setIsComparingOriginal(false);

    if (originalImageUrlRef.current) {
      URL.revokeObjectURL(originalImageUrlRef.current);
      originalImageUrlRef.current = undefined;
    }
    setOriginalImageUrl(undefined);

    if (!originalCanvas) {
      return () => {
        cancelled = true;
      };
    }

    originalCanvas.toBlob((blob) => {
      if (cancelled || !blob) {
        return;
      }

      const nextOriginalImageUrl = URL.createObjectURL(blob);
      originalImageUrlRef.current = nextOriginalImageUrl;
      setOriginalImageUrl(nextOriginalImageUrl);
    }, "image/png");

    return () => {
      cancelled = true;
    };
  }, [state.currentPhoto?.originalData]);

  useEffect(() => {
    return () => {
      if (originalImageUrlRef.current) {
        URL.revokeObjectURL(originalImageUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      !rawSource ||
      currentConfig.rawSourceType !== "arw" ||
      !currentRawDecodeKey ||
      currentRawDecodeKey === lastRawDecodeKeyRef.current
    ) {
      return;
    }

    let cancelled = false;

    setRawDecode({
      isActive: true,
      message: "Applying RAW controls...",
    });

    decodeArwToCanvas(rawSource.bytes, currentConfig)
      .then((canvas) => {
        if (cancelled) {
          return;
        }

        lastRawDecodeKeyRef.current = currentRawDecodeKey;
        loadCanvas(canvas, rawSource.fileName, currentConfig);
      })
      .catch((error) => {
        if (!cancelled) {
          console.error(error);
          setLoadError(true);
          setLoadErrorMessage(
            "We could not apply these RAW settings. Please try gentler RAW values."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRawDecode(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentConfig, currentRawDecodeKey, loadCanvas, rawSource]);

  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  useEffect(() => {
    if (!heicConversion?.isActive || typeof heicConversion.progress === "number") {
      return;
    }

    const timer = window.setInterval(() => {
      setHeicConversion((currentConversion) => {
        if (
          !currentConversion?.isActive ||
          typeof currentConversion.progress === "number"
        ) {
          return currentConversion;
        }

        const currentIndex = HEIC_CONVERSION_MESSAGES.indexOf(
          currentConversion.message
        );
        const nextIndex =
          currentIndex === -1
            ? 0
            : (currentIndex + 1) % HEIC_CONVERSION_MESSAGES.length;

        return {
          ...currentConversion,
          message: HEIC_CONVERSION_MESSAGES[nextIndex],
        };
      });
    }, 2200);

    return () => {
      window.clearInterval(timer);
    };
  }, [heicConversion?.isActive, heicConversion?.progress]);

  useEffect(() => {
    if (!rawDecode?.isActive) {
      return;
    }

    const timer = window.setInterval(() => {
      setRawDecode((currentDecode) => {
        if (!currentDecode?.isActive) {
          return currentDecode;
        }

        const currentIndex = RAW_DECODE_MESSAGES.indexOf(currentDecode.message);
        const nextIndex =
          currentIndex === -1
            ? 0
            : (currentIndex + 1) % RAW_DECODE_MESSAGES.length;

        return {
          ...currentDecode,
          message: RAW_DECODE_MESSAGES[nextIndex],
        };
      });
    }, 2200);

    return () => {
      window.clearInterval(timer);
    };
  }, [rawDecode?.isActive]);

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

  useEffect(() => {
    if (!canCompare) {
      setIsComparingOriginal(false);
    }
  }, [canCompare]);

  const startOriginalCompare = useCallback(() => {
    if (!canCompare) {
      return;
    }

    setIsComparingOriginal(true);
  }, [canCompare]);

  const stopOriginalCompare = useCallback(() => {
    setIsComparingOriginal(false);
  }, []);

  const handleCompareKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.key !== " " && event.key !== "Enter") {
      return;
    }

    event.preventDefault();

    if (!event.repeat) {
      startOriginalCompare();
    }
  };

  const handleCompareKeyUp = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (event.key !== " " && event.key !== "Enter") {
      return;
    }

    event.preventDefault();
    stopOriginalCompare();
  };

  const renderer = useMemo(() => {
    if (loadError) {
      return (
        <div className="rounded-xl border border-red-200 bg-white px-8 py-7 text-center shadow-sm">
          <p className="mb-2 text-sm font-semibold text-slate-950">
            Failed to load image.
          </p>
          <p className="text-xs text-slate-500">
            {loadErrorMessage}
          </p>
        </div>
      );
    }

    if (heicConversion?.isActive) {
      const hasProgress = typeof heicConversion.progress === "number";

      return (
        <div className="w-[min(92vw,420px)] rounded-xl border border-slate-200 bg-white px-7 py-6 text-center shadow-xl shadow-slate-300/40">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
          <p className="text-sm font-semibold text-slate-950">
            Opening HEIC image
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {heicConversion.message}
          </p>
          <div
            className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuemin={hasProgress ? 0 : undefined}
            aria-valuemax={hasProgress ? 100 : undefined}
            aria-valuenow={hasProgress ? heicConversion.progress : undefined}
            aria-label="HEIC conversion progress"
          >
            <div
              className={
                hasProgress
                  ? "h-full rounded-full bg-blue-600 transition-all duration-300"
                  : "h-full w-1/2 animate-pulse rounded-full bg-blue-600"
              }
              style={{
                width: hasProgress
                  ? `${Math.min(
                      100,
                      Math.max(0, heicConversion.progress ?? 0)
                    )}%`
                  : undefined,
              }}
            />
          </div>
          <p className="mt-3 text-[11px] leading-4 text-slate-400">
            This stays in your browser and keeps the preview PNG-backed.
          </p>
        </div>
      );
    }

    if (rawDecode?.isActive) {
      return (
        <div className="w-[min(92vw,420px)] rounded-xl border border-slate-200 bg-white px-7 py-6 text-center shadow-xl shadow-slate-300/40">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
          <p className="text-sm font-semibold text-slate-950">
            Opening Sony ARW
          </p>
          <p className="mt-1 text-xs text-slate-500">{rawDecode.message}</p>
          <div
            className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="RAW decode progress"
          >
            <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-600" />
          </div>
          <p className="mt-3 text-[11px] leading-4 text-slate-400">
            RAW decoding stays local and may take a moment for large files.
          </p>
        </div>
      );
    }

    if (displayedImageUrl) {
      return (
        <Stage
          imageUrl={displayedImageUrl}
          zoom={zoom}
          onZoomChange={changeZoom}
          isProcessing={isProcessing && !isComparingOriginal}
        />
      );
    }

    if (isLoading) {
      return <CustomSpinner />;
    }

    return null;
  }, [
    changeZoom,
    displayedImageUrl,
    heicConversion,
    isComparingOriginal,
    isLoading,
    isProcessing,
    loadError,
    loadErrorMessage,
    rawDecode,
    zoom,
  ]);

  const decreaseZoom = () => {
    changeZoom(-1);
  };

  const increaseZoom = () => {
    changeZoom(1);
  };

  const resetAll = () => {
    resetZoom();
    const nextConfig: IPhotoConfig =
      currentConfig.rawSourceType === "arw"
        ? { ...DEFAULT_PHOTO_CONFIG, rawSourceType: "arw" }
        : { ...DEFAULT_PHOTO_CONFIG };

    if (currentConfig.rawSourceType === "arw") {
      lastRawDecodeKeyRef.current = "";
    }

    dispatch({
      type: AppActionTypes.UPDATE_PHOTO_CONFIG,
      payload: nextConfig,
    });
  };

  const exportImage = () => {
    if (!imageUrl) {
      return;
    }

    const anchor = document.createElement("a");
    anchor.href = imageUrl;
    anchor.download = "photoshots-edit.png";
    anchor.click();
  };

  if (!state.currentPhoto && !isLoading && !loadError && !isFileDecoding) {
    return (
      <div className="flex h-screen min-h-[620px] flex-col bg-[#f4f5f7] px-5 text-slate-900">
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_FILE_ACCEPT}
          className="hidden"
          onChange={loadLocalImage}
        />
        <header className="mx-auto flex h-14 w-full max-w-6xl shrink-0 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm">
              P
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-4 text-slate-950">
                Photoshots
              </h1>
              <p className="text-xs leading-4 text-slate-500">
                Editor workspace
              </p>
            </div>
          </div>
          <AuthStatus compact />
        </header>
        <div className="grid min-h-0 flex-1 place-items-center">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white px-6 py-7 text-center shadow-xl shadow-slate-300/40">
            <div className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm">
              P
            </div>
            <h2 className="text-lg font-semibold text-slate-950">
              Photoshots
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Start with a full-quality local image or the test photo.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={chooseLocalImage}
                disabled={isFileDecoding}
                className="h-10 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
              >
                Load local image
              </button>
              <button
                type="button"
                onClick={loadTestImage}
                disabled={isFileDecoding}
                className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Test image
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen min-h-[620px] flex-col overflow-hidden bg-[#f4f5f7] text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        disabled={isFileDecoding}
        className="hidden"
        onChange={loadLocalImage}
      />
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
              {sourceLabel} - lossless workspace
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-2">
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
            onPointerDown={startOriginalCompare}
            onPointerUp={stopOriginalCompare}
            onPointerCancel={stopOriginalCompare}
            onPointerLeave={stopOriginalCompare}
            onKeyDown={handleCompareKeyDown}
            onKeyUp={handleCompareKeyUp}
            onBlur={stopOriginalCompare}
            disabled={!canCompare}
            className={`h-8 rounded-md border px-3 text-xs font-medium shadow-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${
              isComparingOriginal
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
            aria-label="Hold to compare original"
            aria-pressed={isComparingOriginal}
            title="Hold to compare original"
          >
            Compare
          </button>
          <button
            type="button"
            onClick={resetAll}
            disabled={!state.currentPhoto || isFileDecoding}
            className="h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Reset All
          </button>
          <button
            type="button"
            onClick={exportImage}
            disabled={!hasPhoto || isFileDecoding}
            className="h-8 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            Export PNG
          </button>
          <div className="hidden border-l border-slate-200 pl-2 md:block">
            <AuthStatus compact />
          </div>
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
              {rawDecode?.isActive
                ? "Developing RAW"
                : heicConversion?.isActive
                ? "Converting HEIC"
                : isComparingOriginal
                ? "Original preview"
                : hasPhoto
                ? "Ready"
                : "Loading photo"}{" "}
              - canvas preview
            </span>
            <div className="md:hidden">
              <AuthStatus compact />
            </div>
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
