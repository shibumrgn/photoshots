"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useState } from "react";
import { API } from "@/constants/API";
import type { PublicMedia } from "@/server/media";
import SiteHeader from "@/components/navigation/SiteHeader";
import { getEmbeddedRawPreview, isRawMedia } from "./rawPreview";
import { subscribeProcessingEvents } from "./processingEvents";

type MediaViewerProps = {
  media: PublicMedia;
  currentUserId: string;
  previousPhotoId?: string;
  nextPhotoId?: string;
  position: number;
  photoCount: number;
};

const getErrorMessage = async (response: Response) => {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error ?? "Unable to open media.";
};

const getMediaKind = (contentType: string, fileName: string) => {
  if (contentType.startsWith("image/") || isRawMedia(fileName)) {
    return "image";
  }

  if (contentType.startsWith("video/")) {
    return "video";
  }

  if (contentType.startsWith("audio/")) {
    return "audio";
  }

  return "file";
};

const getRawDisplayBlob = async (original: Blob, fileName: string) => {
  if (fileName.toLowerCase().endsWith(".arw")) {
    try {
      const { decodeArwToCanvas } = await import("@/core/web/rawArw");
      const { DEFAULT_PHOTO_CONFIG } = await import("@/core/config");
      const canvas = await decodeArwToCanvas(new Uint8Array(await original.arrayBuffer()), DEFAULT_PHOTO_CONFIG);
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("RAW preview unavailable")), "image/jpeg", 0.9);
      });
    } catch {
      return getEmbeddedRawPreview(original);
    }
  }
  return getEmbeddedRawPreview(original);
};

const formatBytes = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MediaViewer = ({ media, currentUserId, previousPhotoId, nextPhotoId, position, photoCount }: MediaViewerProps) => {
  const router = useRouter();
  const [mediaUrl, setMediaUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const mediaKind = useMemo(
    () => getMediaKind(media.contentType, media.fileName),
    [media.contentType, media.fileName]
  );
  const rawMedia = isRawMedia(media.fileName);
  const processed = media.processing?.state === "ready";
  const displayUrl = processed ? previewUrl : rawMedia ? previewUrl : mediaUrl;

  useEffect(() => {
    if (media.processing?.state !== "queued" && media.processing?.state !== "processing") return;
    return subscribeProcessingEvents((id) => {
      if (!id || id === media.id) router.refresh();
    });
  }, [media.id, media.processing?.state, router]);

  useEffect(() => {
    const handleArrowKeys = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']") || event.altKey || event.ctrlKey || event.metaKey) return;
      const destination = event.key === "ArrowLeft" ? previousPhotoId : event.key === "ArrowRight" ? nextPhotoId : null;
      if (destination) {
        event.preventDefault();
        router.push(`/media/${destination}`);
      }
    };
    window.addEventListener("keydown", handleArrowKeys);
    return () => window.removeEventListener("keydown", handleArrowKeys);
  }, [nextPhotoId, previousPhotoId, router]);

  useEffect(() => {
    let isCurrent = true;
    let localPreviewUrl = "";
    const controller = new AbortController();

    const loadMediaUrl = async () => {
      setIsLoading(true);
      setError("");
      setMediaUrl("");
      setPreviewUrl("");

      try {
        const response = await fetch(API.MEDIA_DOWNLOAD(media.id), {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(await getErrorMessage(response));
        }

        const data = (await response.json()) as { downloadUrl: string };

        if (isCurrent) setMediaUrl(data.downloadUrl);
        if (rawMedia || processed) {
          let previewDownloadUrl = data.downloadUrl;
          if (processed) {
            const processedResponse = await fetch(`${API.MEDIA_DOWNLOAD(media.id)}?variant=processed`, { cache: "no-store", signal: controller.signal });
            if (!processedResponse.ok) throw new Error("Unable to load processed photo.");
            previewDownloadUrl = ((await processedResponse.json()) as { downloadUrl: string }).downloadUrl;
          }
          const originalResponse = await fetch(previewDownloadUrl, { signal: controller.signal });
          if (!originalResponse.ok) throw new Error("Unable to load RAW image.");
          const preview = processed ? await originalResponse.blob() : await getRawDisplayBlob(await originalResponse.blob(), media.fileName);
          if (isCurrent) {
            localPreviewUrl = URL.createObjectURL(preview);
            setPreviewUrl(localPreviewUrl);
          }
        }
      } catch (loadError) {
        if (isCurrent) {
          setError(
            loadError instanceof Error ? loadError.message : "Unable to open media."
          );
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    };

    loadMediaUrl();

    return () => {
      isCurrent = false;
      controller.abort();
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [media.id, media.fileName, rawMedia, processed]);

  return (
    <main className="media-viewer bg-steel-100 text-steel-900">
      <SiteHeader>
        <Link href="/?section=media" className="site-header__link">Back to dashboard</Link>
      </SiteHeader>
      <div className="media-viewer__frame mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
        <nav className="media-viewer__photo-nav" aria-label="Photo navigation">
          {previousPhotoId ? (
            <Link href={`/media/${previousPhotoId}`} rel="prev" className="media-viewer__photo-link">Previous photo</Link>
          ) : (
            <span className="media-viewer__photo-link" aria-disabled="true">Previous photo</span>
          )}
          <span className="media-viewer__photo-count">{position > 0 ? `${position} of ${photoCount}` : "Media viewer"}</span>
          {nextPhotoId ? (
            <Link href={`/media/${nextPhotoId}`} rel="next" className="media-viewer__photo-link">Next photo</Link>
          ) : (
            <span className="media-viewer__photo-link" aria-disabled="true">Next photo</span>
          )}
        </nav>

        <section className="media-viewer__body">
          <div className="media-viewer__stage">
            {isLoading ? (
              <div className="grid h-full place-items-center px-5 text-sm font-medium text-white">
                Opening media...
              </div>
            ) : null}

            {!isLoading && error ? (
              <div className="grid h-full place-items-center px-5 text-center">
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  {error}
                </p>
              </div>
            ) : null}

            {!isLoading && !error && displayUrl && mediaKind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={displayUrl}
                alt={media.fileName}
                className="media-viewer__image"
                onError={() => setError("This image could not be previewed. Download the original to open it in another app.")}
              />
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "video" ? (
              <video
                src={mediaUrl}
                controls
                className="media-viewer__image bg-black"
              />
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "audio" ? (
              <div className="grid h-full place-items-center px-5">
                <audio src={mediaUrl} controls className="w-full max-w-2xl" />
              </div>
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "file" ? (
              <div className="grid h-full place-items-center px-5 text-center">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Preview is not available for this file type.
                  </p>
                  <a
                    href={mediaUrl}
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-white px-5 text-sm font-semibold text-steel-900 transition-colors hover:bg-steel-200"
                  >
                    Download file
                  </a>
                </div>
              </div>
            ) : null}
          </div>

          <aside className="self-start rounded-xl border border-steel-300 bg-white px-5 py-5 ">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-steel-700">
              Media
            </p>
            <h1 className="mt-2 break-words text-xl font-semibold text-steel-900">
              {media.fileName}
            </h1>
            <dl className="mt-5 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold text-steel-700">Owner</dt>
                <dd className="mt-1 break-words text-steel-800">
                  {media.ownerEmail}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-steel-700">Type</dt>
                <dd className="mt-1 break-words text-steel-800">
                  {media.contentType}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-steel-700">Size</dt>
                <dd className="mt-1 text-steel-800">{formatBytes(media.size)}</dd>
              </div>
            </dl>
            {media.processing && media.processing.state !== "unsupported" ? (
              <p className="mt-5 text-sm text-steel-700" role="status">
                Processing: {media.processing.state === "ready" ? "Ready" : media.processing.state === "queued" ? "Queued" : media.processing.state === "processing" ? "In progress" : "Failed"}
              </p>
            ) : null}
            {media.processing?.state === "failed" && media.ownerId === currentUserId ? (
              <button type="button" className="mt-3 rounded-md border border-steel-600 px-4 py-2 text-sm font-semibold text-steel-700" onClick={async () => {
                const response = await fetch(`/api/media/${media.id}/process/retry`, { method: "POST" });
                if (response.ok) router.refresh();
                else setError(await getErrorMessage(response));
              }}>Retry processing</button>
            ) : null}
            {mediaUrl ? (
              <a
                href={mediaUrl}
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-md border border-steel-600 bg-white px-4 text-sm font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100"
              >
                Download
              </a>
            ) : null}
          </aside>
        </section>
      </div>
    </main>
  );
};

export default MediaViewer;
