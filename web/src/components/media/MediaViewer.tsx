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
    <main className="min-h-screen bg-[#f4f5f7] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-5 sm:px-6 lg:px-8">
        <header className="flex h-14 items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm">
              P
            </div>
            <div>
              <p className="text-sm font-semibold leading-4 text-slate-950">
                Photoshots
              </p>
              <p className="text-xs leading-4 text-slate-500">Media viewer</p>
            </div>
          </Link>
          <Link
            href="/"
            className="h-9 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold leading-5 text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Library
          </Link>
        </header>

        <section className="grid flex-1 gap-5 py-8 lg:grid-cols-[1fr_280px]">
          <div className="min-h-[420px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-300/40">
            {isLoading ? (
              <div className="grid h-full min-h-[420px] place-items-center px-5 text-sm font-medium text-slate-500">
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
                  <p className="text-sm font-semibold text-slate-950">
                    Preview is not available for this file type.
                  </p>
                  <a
                    href={mediaUrl}
                    className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    Download file
                  </a>
                </div>
              </div>
            ) : null}
          </div>

          <aside className="self-start rounded-xl border border-slate-200 bg-white px-5 py-5 shadow-xl shadow-slate-300/40">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Media
            </p>
            <h1 className="mt-2 break-words text-xl font-semibold text-slate-950">
              {media.fileName}
            </h1>
            <dl className="mt-5 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold text-slate-500">Owner</dt>
                <dd className="mt-1 break-words text-slate-800">
                  {media.ownerEmail}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500">Type</dt>
                <dd className="mt-1 break-words text-slate-800">
                  {media.contentType}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500">Size</dt>
                <dd className="mt-1 text-slate-800">{formatBytes(media.size)}</dd>
              </div>
            </dl>
            {mediaUrl ? (
              <a
                href={mediaUrl}
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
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
