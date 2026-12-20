"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { isAllowedPhotoFile, PHOTO_FILE_ACCEPT } from "@/core/formats/photoUpload";
import { API } from "@/constants/API";
import MediaThumbnail from "@/components/media/MediaThumbnail";
import { subscribeProcessingEvents } from "@/components/media/processingEvents";

type ReferenceMedia = {
  id: string;
  fileName: string;
  status: "pending" | "ready";
  processing?: { state: string; generation: number };
};

type SavedStyle = {
  id: string;
  name: string;
  referenceCount: number;
  preview?: string;
  media?: ReferenceMedia;
};

const getErrorMessage = async (response: Response) => {
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error ?? "Something went wrong. Please try again.";
};

const uploadReference = async (file: File): Promise<ReferenceMedia> => {
  const contentType = file.type || "application/octet-stream";
  const created = await fetch(API.MEDIA_UPLOADS, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "style-reference", fileName: file.name, contentType, size: file.size }),
  });
  if (!created.ok) throw new Error(await getErrorMessage(created));
  const { media, partSize } = (await created.json()) as { media: ReferenceMedia; partSize: number };
  try {
    const parts: { etag: string; partNumber: number }[] = [];
    for (let partNumber = 1; partNumber <= Math.ceil(file.size / partSize); partNumber++) {
      const signed = await fetch(API.MEDIA_PARTS(media.id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partNumbers: [partNumber] }),
      });
      if (!signed.ok) throw new Error(await getErrorMessage(signed));
      const { parts: signedParts } = (await signed.json()) as { parts: { partNumber: number; uploadUrl: string }[] };
      const uploadUrl = signedParts.find((part) => part.partNumber === partNumber)?.uploadUrl;
      if (!uploadUrl) throw new Error("Unable to prepare reference upload.");
      const start = (partNumber - 1) * partSize;
      const uploaded = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: file.slice(start, Math.min(file.size, start + partSize)),
      });
      if (!uploaded.ok) throw new Error("Reference upload failed.");
      const etag = uploaded.headers.get("ETag");
      if (!etag) throw new Error("Reference upload completed without an ETag.");
      parts.push({ etag, partNumber });
    }
    const completed = await fetch(API.MEDIA_COMPLETE(media.id), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parts }),
    });
    if (!completed.ok) throw new Error(await getErrorMessage(completed));
    return ((await completed.json()) as { media: ReferenceMedia }).media;
  } catch (error) {
    const aborted = await fetch(API.MEDIA_ABORT(media.id), { method: "POST" }).catch(() => null);
    if (!aborted?.ok) await fetch(API.MEDIA_DETAIL(media.id), { method: "DELETE" }).catch(() => {});
    throw error;
  }
};

export default function StylesWorkspace() {
  const [styles, setStyles] = useState<SavedStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [references, setReferences] = useState<ReferenceMedia[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const loadStyles = useCallback(async () => {
    const response = await fetch("/api/styles", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load styles.");
    setStyles(((await response.json()) as { styles: SavedStyle[] }).styles);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/styles", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load styles.");
      return (await response.json()) as { styles: SavedStyle[] };
    }).then((data) => {
      if (active) setStyles(data.styles);
    }).catch((failure) => {
      if (active) setError(failure instanceof Error ? failure.message : "Could not load styles.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const hasPendingProcessing = styles.some((style) => style.media?.processing?.state === "queued" || style.media?.processing?.state === "processing");
  useEffect(() => {
    if (!hasPendingProcessing) return;
    return subscribeProcessingEvents(() => { void loadStyles().catch(() => {}); });
  }, [hasPendingProcessing, loadStyles]);

  const addReferences = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(""); setNotice("");
    if (files.length + references.length > 4) { setError("A style can have up to four references."); return; }
    const incoming = Array.from(files);
    if (incoming.some((file) => !isAllowedPhotoFile({ fileName: file.name, contentType: file.type }) || file.size > 100 * 1024 * 1024)) {
      setError("Choose supported photos up to 100 MB each.");
      return;
    }
    setBusy(true);
    try {
      for (const file of incoming) {
        const reference = await uploadReference(file);
        setReferences((current) => [...current, reference]);
      }
      setNotice("Reference photos uploaded. RawTherapee is preparing their previews.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not upload reference photos.");
    } finally { setBusy(false); }
  };

  const removeReference = async (reference: ReferenceMedia) => {
    setBusy(true);
    try {
      const response = await fetch(API.MEDIA_DETAIL(reference.id), { method: "DELETE" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setReferences((current) => current.filter((item) => item.id !== reference.id));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not remove reference."); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    setBusy(true);
    setError("");
    const results = await Promise.all(references.map(async (item) => {
      try {
        return (await fetch(API.MEDIA_DETAIL(item.id), { method: "DELETE" })).ok;
      } catch {
        return false;
      }
    }));
    const remaining = references.filter((_, index) => !results[index]);
    setReferences(remaining);
    setBusy(false);
    if (remaining.length) {
      setError("Some references could not be removed. Try cancelling again.");
      return;
    }
    setCreating(false);
    setName("");
    setNotice("");
  };

  const save = async () => {
    setError(""); setNotice("");
    if (!name.trim() || !references.length) { setError("Name the style and upload at least one reference."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/styles", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), mediaIds: references.map((reference) => reference.id) }),
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setName(""); setReferences([]); setCreating(false);
      await loadStyles().then(() => setNotice("Style saved."), () => setNotice("Style saved. Refresh the page to see it."));
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not save this style."); }
    finally { setBusy(false); }
  };

  const remove = async (style: SavedStyle) => {
    if (!window.confirm(`Delete “${style.name}” and its reference photos?`)) return;
    setError(""); setNotice("");
    try {
      const response = await fetch(`/api/styles/${style.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setStyles((current) => current.filter((item) => item.id !== style.id));
      setNotice("Style deleted.");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not delete this style."); }
  };

  return <div className="styles-workspace">
    <div className="styles-workspace__toolbar">
      <p>Reference photos live here, separate from your project library.</p>
      <button type="button" className="styles-button styles-button--primary" disabled={busy} onClick={() => {
        if (creating) void cancel();
        else { setCreating(true); setError(""); }
      }}>{creating ? "Cancel" : "+ New style"}</button>
    </div>
    {error && <p className="styles-message styles-message--error" role="alert">{error}</p>}
    {notice && <p className="styles-message" role="status">{notice}</p>}
    {creating && <section className="styles-create" aria-label="Create a style">
      <div><h2>Create a style</h2><p>Upload one to four reference photos. These will not appear in your project library.</p></div>
      <label className="styles-field">Style name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="e.g. Warm evening light" /></label>
      <input ref={inputRef} type="file" accept={PHOTO_FILE_ACCEPT} multiple hidden onChange={(event) => { void addReferences(event.target.files); event.target.value = ""; }} />
      <button type="button" className="styles-button styles-button--secondary" disabled={busy || references.length >= 4} onClick={() => inputRef.current?.click()}>{busy ? "Uploading…" : "Upload references"}</button>
      {references.length > 0 && <div className="styles-create__references">{references.map((reference) => <div key={reference.id}>
        <MediaThumbnail id={reference.id} fileName={reference.fileName} status={reference.status} processing={reference.processing} />
        <p>{reference.fileName}</p>
        <button type="button" disabled={busy} onClick={() => void removeReference(reference)}>Remove</button>
      </div>)}</div>}
      <button type="button" className="styles-button styles-button--primary" disabled={busy || !references.length || !name.trim()} onClick={() => void save()}>Save style</button>
    </section>}
    {loading ? <p role="status" className="styles-empty">Loading your styles…</p> : styles.length === 0 && !creating ? <div className="styles-empty">
      <h2>Your styles start with reference photos.</h2><p>Upload photos here to collect the looks you want to keep.</p>
      <button type="button" className="styles-button styles-button--primary" onClick={() => setCreating(true)}>Add your first style</button>
    </div> : null}
    <div className="styles-grid">{styles.map((style) => <article className="styles-card" key={style.id}>
      <div className="styles-card__image">
        {style.media ? <MediaThumbnail id={style.media.id} fileName={style.media.fileName} status={style.media.status} processing={style.media.processing} /> : style.preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={style.preview} alt={`Reference for ${style.name}`} />
        ) : <span>Reference unavailable</span>}
        {style.referenceCount > 1 && <span>{style.referenceCount} references</span>}
      </div>
      <div className="styles-card__body">
        <h2>{style.name}</h2><p>{style.referenceCount} reference {style.referenceCount === 1 ? "photo" : "photos"}</p>
        <div className="styles-card__actions"><button type="button" className="styles-button styles-button--text" onClick={() => void remove(style)}>Delete</button></div>
      </div>
    </article>)}</div>
    <p className="mt-6 text-sm text-steel-700">Looking for project photos? <Link href="/?section=media" className="underline">Open your media library</Link>.</p>
  </div>;
}
