"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { API } from "@/constants/API";
import type { PublicMedia } from "@/server/media";

type MediaViewerProps = {
  media: PublicMedia;
};

const getErrorMessage = async (response: Response) => {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error ?? "Unable to open media.";
};

const getMediaKind = (contentType: string) => {
  if (contentType.startsWith("image/")) {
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

const formatBytes = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const MediaViewer = ({ media }: MediaViewerProps) => {
  const [mediaUrl, setMediaUrl] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const mediaKind = useMemo(
    () => getMediaKind(media.contentType),
    [media.contentType]
  );

  useEffect(() => {
    let isCurrent = true;

    const loadMediaUrl = async () => {
      setIsLoading(true);
      setError("");

      try {
        const response = await fetch(API.MEDIA_DOWNLOAD(media.id), {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(await getErrorMessage(response));
        }

        const data = (await response.json()) as { downloadUrl: string };

        if (isCurrent) {
          setMediaUrl(data.downloadUrl);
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
    };
  }, [media.id]);

  return (
    <main className="min-h-screen bg-steel-100 text-steel-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
        <header className="flex min-h-20 items-center justify-between border-b border-steel-300">
          <Link href="/" className="flex items-center gap-3">
            <div>
              <p className="text-lg font-semibold leading-5 text-steel-900">
                Photoshots
              </p>
              <p className="text-xs leading-4 text-steel-700">Media viewer</p>
            </div>
          </Link>
          <Link
            href="/"
            className="h-9 rounded-md border border-steel-600 bg-white px-4 py-2 text-sm font-semibold leading-5 text-steel-700 shadow-sm transition hover:bg-steel-100"
          >
            Library
          </Link>
        </header>

        <section className="grid flex-1 gap-5 py-8 lg:grid-cols-[1fr_280px]">
          <div className="min-h-[420px] overflow-hidden rounded-xl bg-[#202020]">
            {isLoading ? (
              <div className="grid h-full min-h-[420px] place-items-center px-5 text-sm font-medium text-white">
                Opening media...
              </div>
            ) : null}

            {!isLoading && error ? (
              <div className="grid h-full min-h-[420px] place-items-center px-5 text-center">
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  {error}
                </p>
              </div>
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl}
                alt={media.fileName}
                className="h-full min-h-[420px] w-full object-contain"
              />
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "video" ? (
              <video
                src={mediaUrl}
                controls
                className="h-full min-h-[420px] w-full bg-black object-contain"
              />
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "audio" ? (
              <div className="grid h-full min-h-[420px] place-items-center px-5">
                <audio src={mediaUrl} controls className="w-full max-w-2xl" />
              </div>
            ) : null}

            {!isLoading && !error && mediaUrl && mediaKind === "file" ? (
              <div className="grid h-full min-h-[420px] place-items-center px-5 text-center">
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
