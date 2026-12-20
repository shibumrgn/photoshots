"use client";
import NextImage from "next/image";
import Link from "next/link";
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
import SiteHeader from "@/components/navigation/SiteHeader";
import { analyzeCanvas } from "@/components/styles/styleAnalysis";
import type { StyleAnalysis } from "@/server/mongodb";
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
  const baseUrl = "/landscape-sample.png";
  const [imageUrl, setImageUrl] = useState<string>();
  const [sourceLabel, setSourceLabel] = useState("No image selected");
  const [originalImageUrl, setOriginalImageUrl] = useState<string>();
  const [isComparingOriginal, setIsComparingOriginal] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [canvasTone, setCanvasTone] = useState<"dark" | "mid" | "light">("dark");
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
  const [styles, setStyles] = useState<{ id: string; name: string; analysis: StyleAnalysis }[]>([]);
  const [selectedStyleId, setSelectedStyleId] = useState("");
  const [styleStrength, setStyleStrength] = useState(65);
  const [styleMessage, setStyleMessage] = useState("");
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

  useEffect(() => {
    let active = true;
    const requestedStyle = new URLSearchParams(window.location.search).get("style") ?? "";
    fetch("/api/styles?summary=1", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) return { styles: [] };
      return response.json();
    }).then((data: { styles: { id: string; name: string; analysis: StyleAnalysis }[] }) => {
      if (!active) return;
      setStyles(data.styles);
      if (data.styles.some((style) => style.id === requestedStyle)) setSelectedStyleId(requestedStyle);
    }).catch(() => { if (active) setStyleMessage("Styles could not be loaded."); });
    return () => { active = false; };
  }, []);

  const applyStyle = () => {
    const style = styles.find((item) => item.id === selectedStyleId);
    const original = state.currentPhoto?.originalData;
    if (!style || !original) return;
    const source = analyzeCanvas(original);
    const strength = styleStrength / 100;
    const difference = (key: keyof Omit<StyleAnalysis, "palette">) => style.analysis[key] - source[key];
    const bounded = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
    const nextConfig: IPhotoConfig = {
      ...currentConfig,
      brightness: bounded(1 + difference("brightness") / 100 * strength, 0.75, 1.25),
      contrast: bounded(1 + difference("contrast") / 100 * strength, 0.7, 1.3),
      saturation: bounded(Math.round(difference("saturation") * strength), -40, 40),
      red: bounded(Math.round(difference("warmth") * strength * 0.35), -18, 18),
      blue: bounded(Math.round(-difference("warmth") * strength * 0.35), -18, 18),
    };
    dispatch({ type: AppActionTypes.UPDATE_PHOTO_CONFIG, payload: nextConfig });
    setStyleMessage(`Applied ${style.name} at ${styleStrength}% strength. Adjust the controls to refine it.`);
  };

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
          <p className="mb-2 text-sm font-semibold text-steel-900">
            Failed to load image.
          </p>
          <p className="text-xs text-steel-700">
            {loadErrorMessage}
          </p>
        </div>
      );
    }

    if (heicConversion?.isActive) {
      const hasProgress = typeof heicConversion.progress === "number";

      return (
        <div className="w-[min(92vw,420px)] rounded-xl border border-steel-300 bg-white px-7 py-6 text-center ">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-steel-300 border-t-steel-900" />
          <p className="text-sm font-semibold text-steel-900">
            Opening HEIC image
          </p>
          <p className="mt-1 text-xs text-steel-700">
            {heicConversion.message}
          </p>
          <div
            className="mt-5 h-2 overflow-hidden rounded-full bg-steel-200"
            role="progressbar"
            aria-valuemin={hasProgress ? 0 : undefined}
            aria-valuemax={hasProgress ? 100 : undefined}
            aria-valuenow={hasProgress ? heicConversion.progress : undefined}
            aria-label="HEIC conversion progress"
          >
            <div
              className={
                hasProgress
                  ? "h-full rounded-full bg-steel-900 transition-all duration-300"
                  : "h-full w-1/2 animate-pulse rounded-full bg-steel-900"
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
          <p className="mt-3 text-[11px] leading-4 text-steel-700">
            This stays in your browser and keeps the preview PNG-backed.
          </p>
        </div>
      );
    }

    if (rawDecode?.isActive) {
      return (
        <div className="w-[min(92vw,420px)] rounded-xl border border-steel-300 bg-white px-7 py-6 text-center ">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
          <p className="text-sm font-semibold text-steel-900">
            Opening Sony ARW
          </p>
          <p className="mt-1 text-xs text-steel-700">{rawDecode.message}</p>
          <div
            className="mt-5 h-2 overflow-hidden rounded-full bg-steel-200"
            role="progressbar"
            aria-label="RAW decode progress"
          >
            <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-600" />
          </div>
          <p className="mt-3 text-[11px] leading-4 text-steel-700">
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
          canvasTone={canvasTone}
        />
      );
    }

    if (isLoading) {
      return <CustomSpinner />;
    }

    return null;
  }, [
    canvasTone,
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
      <div className="flex min-h-screen flex-col bg-steel-100 text-steel-900">
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_FILE_ACCEPT}
          className="hidden"
          onChange={loadLocalImage}
        />
        <SiteHeader><Link href="/?section=styles" className="site-header__link">My styles</Link><Link href="/?section=media" className="site-header__link">Dashboard</Link></SiteHeader>
        <div className="mx-auto grid w-full max-w-[1440px] min-h-0 flex-1 items-center gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:gap-16 lg:px-12">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#202020]">
            <NextImage src="/landscape-sample.png" alt="Illustrative coastal landscape" fill sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" />
          </div>
          <div className="max-w-md">
            <h2 className="editorial text-5xl leading-[1.12] text-steel-900">Begin with a photograph.</h2>
            <p className="mt-5 text-base leading-7 text-steel-700">Open an image from your device, or explore the editor with our sample. Your original stays available for comparison.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={chooseLocalImage}
                disabled={isFileDecoding}
                className="setup-button setup-button--primary"
              >
                Load local image
              </button>
              <button
                type="button"
                onClick={loadTestImage}
                disabled={isFileDecoding}
                className="min-h-11 rounded-lg border border-steel-600 bg-white px-5 text-sm font-semibold text-steel-900 transition-colors hover:bg-steel-200 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Test image
              </button>
            </div>
            <p className="mt-5 text-xs text-steel-700">Sample image is illustrative and generated for Photoshots.</p>
            {selectedStyleId && <p className="mt-3 text-sm text-steel-700">Your selected style is ready. Load a photo to apply it.</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen min-h-[620px] flex-col overflow-hidden bg-steel-100 text-steel-900">
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_FILE_ACCEPT}
        disabled={isFileDecoding}
        className="hidden"
        onChange={loadLocalImage}
      />
      <SiteHeader><Link href="/?section=styles" className="site-header__link">My styles</Link><Link href="/?section=media" className="site-header__link">Dashboard</Link></SiteHeader>
      <div className="flex min-h-16 shrink-0 items-center justify-between gap-3 border-b border-steel-300 bg-white px-4 sm:px-6" role="toolbar" aria-label="Editor controls">
        <div className="flex items-center gap-3">
          <div>
            <p className="text-xs font-semibold leading-4 text-steel-700">
              {sourceLabel}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden items-center rounded-md border border-steel-600 bg-white shadow-sm sm:flex">
            <button
              type="button"
              onClick={decreaseZoom}
              disabled={zoom <= MIN_ZOOM}
              className="grid h-8 w-8 place-items-center rounded-l-md text-sm font-semibold text-steel-700 transition hover:bg-steel-100 disabled:cursor-not-allowed disabled:opacity-45"
              aria-label="Zoom out"
              title="Zoom out"
            >
              -
            </button>
            <button
              type="button"
              onClick={resetZoom}
              className="h-8 min-w-[58px] border-x border-steel-300 px-2 text-xs font-semibold tabular-nums text-steel-700 transition hover:bg-steel-100"
              aria-label="Reset zoom"
              title="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={increaseZoom}
              disabled={zoom >= MAX_ZOOM}
              className="grid h-8 w-8 place-items-center rounded-r-md text-sm font-semibold text-steel-700 transition hover:bg-steel-100 disabled:cursor-not-allowed disabled:opacity-45"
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
                ? "border-steel-900 bg-steel-200 text-steel-800"
                : "border-steel-600 bg-white text-steel-700 hover:bg-steel-100"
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
            className="h-8 rounded-md border border-steel-600 bg-white px-3 text-xs font-medium text-steel-700 shadow-sm transition hover:bg-steel-100 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Reset All
          </button>
          <button
            type="button"
            onClick={exportImage}
            disabled={!hasPhoto || isFileDecoding}
            className="editor-export-button"
          >
            Export PNG
          </button>
        </div>
      </div>

      <div className="editor-style-bar">
        <label>Reference style<select value={selectedStyleId} onChange={(event) => { setSelectedStyleId(event.target.value); setStyleMessage(""); }}>
          <option value="">Choose a style</option>{styles.map((style) => <option key={style.id} value={style.id}>{style.name}</option>)}
        </select></label>
        <label>Strength <strong>{styleStrength}%</strong><input type="range" min="0" max="100" value={styleStrength} onChange={(event) => setStyleStrength(Number(event.target.value))} /></label>
        <button type="button" className="styles-button styles-button--primary" disabled={!selectedStyleId || !state.currentPhoto || isFileDecoding} onClick={applyStyle}>Apply style</button>
        {styleMessage && <span role="status">{styleMessage}</span>}
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="h-[300px] min-h-0 w-full shrink-0 border-b border-steel-300 bg-white sm:h-[340px] lg:h-auto lg:w-[292px] lg:border-b-0 lg:border-r">
          <ToolBox />
        </aside>

        <main className={`flex min-h-0 flex-1 flex-col ${canvasTone === "dark" ? "bg-[#202020]" : canvasTone === "mid" ? "bg-[#808080]" : "bg-[#F0F0F0]"}`}>
          <div className="min-h-0 flex-1 overflow-auto p-5 md:p-8">
            <div className="flex min-h-full min-w-max items-center justify-center">
              {renderer}
            </div>
          </div>

          <footer className="editor-footer">
            <span className="hidden sm:inline">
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
            <div className="flex items-center rounded-md border border-steel-600 bg-white shadow-sm sm:hidden">
              <button
                type="button"
                onClick={decreaseZoom}
                disabled={zoom <= MIN_ZOOM}
                className="grid h-7 w-7 place-items-center rounded-l-md text-sm font-semibold text-steel-700 disabled:cursor-not-allowed disabled:opacity-45"
                aria-label="Zoom out"
              >
                -
              </button>
              <button
                type="button"
                onClick={resetZoom}
                className="h-7 min-w-[52px] border-x border-steel-300 px-2 text-xs font-semibold tabular-nums text-steel-700"
                aria-label="Reset zoom"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={increaseZoom}
                disabled={zoom >= MAX_ZOOM}
                className="grid h-7 w-7 place-items-center rounded-r-md text-sm font-semibold text-steel-700 disabled:cursor-not-allowed disabled:opacity-45"
                aria-label="Zoom in"
              >
                +
              </button>
            </div>
            <label className="editor-canvas-control">
              <span className="hidden sm:inline">Canvas</span>
              <select aria-label="Canvas background" value={canvasTone} onChange={(event) => setCanvasTone(event.target.value as "dark" | "mid" | "light")} className="editor-canvas-select">
                <option value="dark">Dark</option>
                <option value="mid">Mid grey</option>
                <option value="light">Light</option>
              </select>
            </label>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default ImageEditor;
