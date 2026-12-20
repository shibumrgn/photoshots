"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { API } from "@/constants/API";
import type { PublicMedia } from "@/server/media";
import SiteHeader from "@/components/navigation/SiteHeader";
import MediaThumbnail from "@/components/media/MediaThumbnail";
import { subscribeProcessingEvents } from "@/components/media/processingEvents";

type StyleReference = {
  id: string;
  name: string;
  referenceCount: number;
  preview?: string;
  media?: {
    id: string;
    fileName: string;
    status: "pending" | "ready";
    processing?: { state: string; generation: number };
  };
};

export default function PhotoEditorLayout({ media }: { media: PublicMedia }) {
  const router = useRouter();
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [styles, setStyles] = useState<StyleReference[]>([]);
  const [stylesError, setStylesError] = useState("");
  const [stylesLoading, setStylesLoading] = useState(true);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);
  const processed = media.processing?.state === "ready";

  useEffect(() => {
    if (!processed) return;
    const controller = new AbortController();
    fetch(`${API.MEDIA_DOWNLOAD(media.id)}?variant=processed`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the processed photo.");
        return (await response.json()) as { downloadUrl: string };
      })
      .then(({ downloadUrl }) => { if (!controller.signal.aborted) setPhotoUrl(downloadUrl); })
      .catch((error) => { if (!controller.signal.aborted) setPhotoError(error instanceof Error ? error.message : "Could not load the photo."); });
    return () => controller.abort();
  }, [media.id, processed, media.processing?.generation]);

  useEffect(() => {
    if (media.processing?.state !== "queued" && media.processing?.state !== "processing") return;
    return subscribeProcessingEvents((id) => { if (!id || id === media.id) router.refresh(); });
  }, [media.id, media.processing?.state, router]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/styles", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load your styles.");
        return (await response.json()) as { styles: StyleReference[] };
      })
      .then(({ styles }) => { if (!controller.signal.aborted) setStyles(styles); })
      .catch((error) => { if (!controller.signal.aborted) setStylesError(error instanceof Error ? error.message : "Could not load your styles."); })
      .finally(() => { if (!controller.signal.aborted) setStylesLoading(false); });
    return () => controller.abort();
  }, []);

  const selectedStyle = styles.find((style) => style.id === selectedStyleId);

  return <main className="photo-editor">
    <SiteHeader>
      <Link href="/?section=styles" className="site-header__link">My styles</Link>
      <Link href={`/media/${media.id}`} className="site-header__link">Back to photo</Link>
    </SiteHeader>
    <h1 className="sr-only">{media.fileName}</h1>
    <div className="photo-editor__body">
      <section className="photo-editor__stage" aria-label="Project photo">
        {photoUrl && !photoError ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={media.fileName} onError={() => setPhotoError("Could not display the processed photo.")} />
        ) : <p role="status">{photoError || (media.processing?.state === "failed" ? "Photo processing failed." : processed ? "Loading processed photo…" : "Preparing photo preview…")}</p>}
      </section>
      <aside className="photo-editor__references" aria-label="Reference styles">
        <div className="photo-editor__references-heading">
          <span className="photo-editor__eyebrow">My styles</span>
          <h2>Reference photos</h2>
          <p>Choose one style to keep beside your project photo.</p>
        </div>
        {stylesLoading ? <p className="photo-editor__message" role="status">Loading references…</p> : null}
        {stylesError ? <p className="photo-editor__message" role="alert">{stylesError}</p> : null}
        {!stylesLoading && !stylesError && styles.length === 0 ? <div className="photo-editor__empty"><p>No reference styles yet.</p><Link href="/?section=styles">Add references in My styles</Link></div> : null}
        <div className="photo-editor__reference-grid">
          {styles.map((style) => <button
            key={style.id}
            type="button"
            className="photo-editor__reference"
            aria-pressed={selectedStyleId === style.id}
            onClick={() => setSelectedStyleId((current) => current === style.id ? null : style.id)}
          >
            <span className="photo-editor__reference-image">
              {style.media ? <MediaThumbnail id={style.media.id} fileName={style.media.fileName} status={style.media.status} processing={style.media.processing} /> : style.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={style.preview} alt="" />
              ) : <span>Preview unavailable</span>}
            </span>
            <span className="photo-editor__reference-name">{style.name}</span>
            <span className="photo-editor__reference-count">{style.referenceCount} {style.referenceCount === 1 ? "photo" : "photos"}</span>
          </button>)}
        </div>
        {selectedStyle ? <p className="photo-editor__selection" role="status">Selected: {selectedStyle.name}</p> : null}
      </aside>
    </div>
  </main>;
}
