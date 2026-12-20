"use client";

import { useEffect, useRef, useState } from "react";
import { API } from "@/constants/API";

type MediaThumbnailProps = {
  id: string;
  fileName: string;
  contentType?: string;
  status: "pending" | "ready";
  processing?: { state: string; generation: number };
};

export default function MediaThumbnail({ id, status, processing }: MediaThumbnailProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [isUnavailable, setIsUnavailable] = useState(false);
  const processed = processing?.state === "ready";

  useEffect(() => {
    if (!processed || status !== "ready") return;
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
  }, [processed, status]);

  useEffect(() => {
    if (!isVisible || !processed || status !== "ready") return;
    const controller = new AbortController();
    fetch(`${API.MEDIA_DOWNLOAD(id)}?variant=processed`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load preview");
        return response.json() as Promise<{ downloadUrl: string }>;
      })
      .then(({ downloadUrl }) => { if (!controller.signal.aborted) setThumbnailUrl(downloadUrl); })
      .catch(() => { if (!controller.signal.aborted) setIsUnavailable(true); });
    return () => controller.abort();
  }, [id, status, isVisible, processed, processing?.generation]);

  return (
    <div ref={hostRef} className="media-thumbnail">
      {thumbnailUrl && processed && !isUnavailable ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbnailUrl} alt="" loading="lazy" onError={() => setIsUnavailable(true)} />
      ) : (
        <span className="media-thumbnail__fallback">
          {status !== "ready" ? "Preparing file" : processing?.state === "failed" ? "Processing failed" : processing?.state === "unsupported" ? "Preview unavailable" : isUnavailable ? "Preview unavailable" : "Processing photo…"}
        </span>
      )}
    </div>
  );
}
