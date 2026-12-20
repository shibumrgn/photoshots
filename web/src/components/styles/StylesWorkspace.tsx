"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { StyleAnalysis, StyleReferenceDocument } from "@/server/mongodb";
import { combineAnalyses } from "./styleAnalysis";
import { prepareReference } from "./prepareReference";

type SavedStyle = {
  id: string;
  name: string;
  references: StyleReferenceDocument[];
  analysis: StyleAnalysis;
};

const describe = (analysis: StyleAnalysis) => [
  analysis.warmth >= 57 ? "Warm tones" : analysis.warmth <= 43 ? "Cool tones" : "Neutral tones",
  analysis.contrast >= 48 ? "Bold contrast" : analysis.contrast <= 25 ? "Soft contrast" : "Balanced contrast",
  analysis.saturation <= 28 ? "Muted color" : analysis.saturation >= 58 ? "Vivid color" : "Natural color",
].join(" · ");

const metrics: { key: keyof Omit<StyleAnalysis, "palette">; label: string }[] = [
  { key: "warmth", label: "Warmth" },
  { key: "contrast", label: "Contrast" },
  { key: "brightness", label: "Brightness" },
  { key: "saturation", label: "Saturation" },
  { key: "shadows", label: "Shadows" },
  { key: "highlights", label: "Highlights" },
];

export default function StylesWorkspace() {
  const [styles, setStyles] = useState<SavedStyle[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [references, setReferences] = useState<StyleReferenceDocument[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/styles", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Could not load styles.");
      return response.json();
    }).then((data: { styles: SavedStyle[] }) => {
      if (active) setStyles(data.styles);
    }).catch((failure) => {
      if (active) setError(failure instanceof Error ? failure.message : "Could not load styles.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const addReferences = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    setNotice("");
    if (files.length + references.length > 4) {
      setError("A style can have up to four references.");
      return;
    }
    setBusy(true);
    try {
      const prepared: StyleReferenceDocument[] = [];
      for (const file of Array.from(files)) prepared.push(await prepareReference(file));
      setReferences((current) => [...current, ...prepared]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not read the image.");
    } finally { setBusy(false); }
  };

  const save = async () => {
    setError("");
    setNotice("");
    if (!name.trim() || !references.length) {
      setError("Name the style and upload at least one reference.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/styles", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), references, analysis: combineAnalyses(references.map((reference) => reference.analysis)) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save this style.");
      const refreshed = await fetch("/api/styles", { cache: "no-store" });
      if (!refreshed.ok) throw new Error("Style saved, but the list could not refresh.");
      setStyles((await refreshed.json()).styles);
      setName(""); setReferences([]); setCreating(false); setNotice("Style saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save this style.");
    } finally { setBusy(false); }
  };

  const remove = async (style: SavedStyle) => {
    if (!window.confirm(`Delete “${style.name}” and its reference previews?`)) return;
    setError(""); setNotice("");
    try {
      const response = await fetch(`/api/styles/${style.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete this style.");
      setStyles((current) => current.filter((item) => item.id !== style.id));
      setNotice("Style deleted.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not delete this style.");
    }
  };

  return <div className="styles-workspace">
    <div className="styles-workspace__toolbar">
      <p>Reference measurements are a starting point for editing. No AI is used.</p>
      <button type="button" className="styles-button styles-button--primary" onClick={() => { setCreating((value) => !value); setError(""); }}>
        {creating ? "Cancel" : "+ New style"}
      </button>
    </div>
    {error && <p className="styles-message styles-message--error" role="alert">{error}</p>}
    {notice && <p className="styles-message" role="status">{notice}</p>}
    {creating && <section className="styles-create" aria-label="Create a style">
      <div><h2>Create a style</h2><p>Upload one to four photos that show the look you want.</p></div>
      <label className="styles-field">Style name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="e.g. Warm evening light" /></label>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.arw" multiple hidden onChange={(event) => { void addReferences(event.target.files); event.target.value = ""; }} />
      <button type="button" className="styles-button styles-button--secondary" disabled={busy || references.length >= 4} onClick={() => inputRef.current?.click()}>
        {busy ? "Analyzing photos…" : "Upload references"}
      </button>
      {references.length > 0 && <div className="styles-create__references">{references.map((reference, index) => <div key={`${reference.fileName}-${index}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={reference.preview} alt={reference.fileName} />
        <button type="button" aria-label={`Remove ${reference.fileName}`} onClick={() => setReferences((current) => current.filter((_, position) => position !== index))}>Remove</button>
      </div>)}</div>}
      <button type="button" className="styles-button styles-button--primary" disabled={busy || !references.length || !name.trim()} onClick={save}>Save style</button>
    </section>}
    {loading ? <p role="status" className="styles-empty">Loading your styles…</p> : styles.length === 0 && !creating ? <div className="styles-empty">
      <h2>Your styles start with your photos.</h2><p>Upload a reference to see its colors, light, and contrast here.</p>
      <button type="button" className="styles-button styles-button--primary" onClick={() => setCreating(true)}>Upload your first reference</button>
    </div> : null}
    <div className="styles-grid">{styles.map((style) => <article className="styles-card" key={style.id}>
      <div className="styles-card__image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={style.references[0].preview} alt={`Reference for ${style.name}`} />
        {style.references.length > 1 && <span>{style.references.length} references</span>}
      </div>
      <div className="styles-card__body">
        <h2>{style.name}</h2><p>{describe(style.analysis)}</p>
        <div className="styles-palette" aria-label="Extracted color palette">{style.analysis.palette.map((color, index) => <span key={index} style={{ backgroundColor: color }} title={color}><span className="sr-only">{color}</span></span>)}</div>
        <dl className="styles-metrics">{metrics.map(({ key, label }) => <div key={key}><dt>{label}</dt><dd>{style.analysis[key]}%</dd></div>)}</dl>
        <div className="styles-card__actions"><Link className="styles-button styles-button--primary" href={`/editor?style=${style.id}`}>Use in editor</Link>
          <button type="button" className="styles-button styles-button--text" onClick={() => void remove(style)}>Delete</button></div>
      </div>
    </article>)}</div>
  </div>;
}
