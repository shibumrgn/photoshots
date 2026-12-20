"use client";

import { useEffect, useRef, useState } from "react";
import { API } from "@/constants/API";

type MediaThumbnailProps = {
  id: string;
  fileName: string;
  contentType: string;
  status: "pending" | "ready";
};

const RAW_EXTENSIONS = new Set(["arw", "cr2", "cr3", "dng", "nef", "orf", "raf", "raw", "rw2"]);
const IMAGE_EXTENSIONS = new Set(["avif", "bmp", "gif", "heic", "heif", "jpeg", "jpg", "png", "tif", "tiff", "webp"]);
const MAX_THUMBNAIL_EDGE = 640;
const MAX_CACHED_THUMBNAILS = 80;
const thumbnailCache = new Map<string, Blob>();

const getExtension = (fileName: string) => fileName.split(".").pop()?.toLowerCase() ?? "";

const makeSmallJpeg = async (blob: Blob) => {
  const image = await createImageBitmap(blob);
  try {
    const scale = Math.min(1, MAX_THUMBNAIL_EDGE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Preview unavailable")), "image/jpeg", 0.8);
    });
  } finally {
    image.close();
  }
};

const getRawPreview = async (blob: Blob) => {
  const { default: LibRaw } = await import("libraw-wasm");
  const decoder = new LibRaw();
  try {
    await decoder.open(new Uint8Array(await blob.arrayBuffer()));
    const thumbnail = await decoder.thumbnailData();
    if (!thumbnail || thumbnail.format !== "jpeg") throw new Error("Embedded preview unavailable");
    return new Blob([new Uint8Array(thumbnail.data)], { type: "image/jpeg" });
  } finally {
    decoder.dispose();
  }
};

const loadThumbnail = async (id: string, fileName: string, contentType: string, signal: AbortSignal) => {
  const cached = thumbnailCache.get(id);
  if (cached) return cached;
  const response = await fetch(API.MEDIA_DOWNLOAD(id), { cache: "no-store", signal });
  if (!response.ok) throw new Error("Unable to load preview");
  const { downloadUrl } = (await response.json()) as { downloadUrl: string };
  const originalResponse = await fetch(downloadUrl, { signal });
  if (!originalResponse.ok) throw new Error("Unable to load original");
  const original = await originalResponse.blob();
  const extension = getExtension(fileName);
  let preview: Blob;
  if (RAW_EXTENSIONS.has(extension)) preview = await makeSmallJpeg(await getRawPreview(original));
  else if (extension === "heic" || extension === "heif") {
    const { convertHeicBlobToPng } = await import("@/core/web/heic");
    preview = await makeSmallJpeg(await convertHeicBlobToPng(new File([original], fileName, { type: contentType })));
  } else preview = await makeSmallJpeg(original);
  if (!signal.aborted) {
    thumbnailCache.set(id, preview);
    if (thumbnailCache.size > MAX_CACHED_THUMBNAILS) thumbnailCache.delete(thumbnailCache.keys().next().value!);
  }
  return preview;
};

export default function MediaThumbnail({ id, fileName, contentType, status }: MediaThumbnailProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [isUnavailable, setIsUnavailable] = useState(false);
  const extension = getExtension(fileName);
  const canPreview = contentType.startsWith("image/") || RAW_EXTENSIONS.has(extension) || IMAGE_EXTENSIONS.has(extension);

  useEffect(() => {
    if (!canPreview || status !== "ready") return;
    const host = hostRef.current;
    if (!host) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "160px" });
    observer.observe(host);
    return () => observer.disconnect();
  }, [canPreview, status]);

  useEffect(() => {
    if (!isVisible || !canPreview || status !== "ready") return;
    const controller = new AbortController();
    let url = "";
    loadThumbnail(id, fileName, contentType, controller.signal)
      .then((preview) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(preview);
        setThumbnailUrl(url);
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsUnavailable(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, fileName, contentType, status, isVisible, canPreview]);

  return (
    <div ref={hostRef} className="media-thumbnail">
      {thumbnailUrl ? (
        // Generated from the authenticated original at a bounded size.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnailUrl} alt="" loading="lazy" />
      ) : (
        <span className="media-thumbnail__fallback">
          {status !== "ready" ? "Preparing file" : isUnavailable ? "Preview unavailable" : canPreview ? "Loading preview…" : "No preview"}
        </span>
      )}
    </div>
  );
}
