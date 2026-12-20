import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getStylesCollection, type StyleAnalysis, type StyleReferenceDocument } from "@/server/mongodb";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 2_500_000;
const PREVIEW_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const validAnalysis = (value: unknown): value is StyleAnalysis => {
  if (!value || typeof value !== "object") return false;
  const analysis = value as Partial<StyleAnalysis>;
  return (["brightness", "contrast", "warmth", "saturation", "shadows", "highlights"] as const)
    .every((key) => typeof analysis[key] === "number" && Number.isFinite(analysis[key]) && analysis[key]! >= 0 && analysis[key]! <= 100)
    && Array.isArray(analysis.palette)
    && analysis.palette.length === 5
    && analysis.palette.every((color) => typeof color === "string" && COLOR_PATTERN.test(color));
};

const validReferences = (value: unknown): value is StyleReferenceDocument[] =>
  Array.isArray(value) && value.length >= 1 && value.length <= 4 && value.every((reference) => {
    if (!reference || typeof reference !== "object") return false;
    const item = reference as Partial<StyleReferenceDocument>;
    return typeof item.fileName === "string" && item.fileName.trim().length > 0
      && item.fileName.length <= 200
      && typeof item.preview === "string" && item.preview.length <= 450_000
      && PREVIEW_PATTERN.test(item.preview)
      && validAnalysis(item.analysis);
  });

export const GET = async (request: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  const styles = await getStylesCollection();
  const summary = request.nextUrl.searchParams.has("summary");
  const items = await styles.find({ ownerId: new ObjectId(user.id) }).sort({ createdAt: -1 }).limit(40).toArray();
  return NextResponse.json({ styles: items.map((item) => ({
    id: item._id.toString(), name: item.name,
    ...(!summary && { references: item.references }),
    analysis: item.analysis, createdAt: item.createdAt.toISOString(),
  })) }, { headers: { "Cache-Control": "private, no-store" } });
};

export const POST = async (request: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return jsonError("Request body must be JSON.", 415);
  }
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return jsonError("Style upload is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader) return jsonError("Missing style data.", 400);
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BODY_BYTES) {
      await reader.cancel();
      return jsonError("Style upload is too large.", 413);
    }
    chunks.push(value);
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch { return jsonError("Invalid JSON body.", 400); }
  if (!body || typeof body !== "object") return jsonError("Invalid style.", 400);
  const input = body as { name?: unknown; references?: unknown; analysis?: unknown };
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 100 || !validReferences(input.references) || !validAnalysis(input.analysis)) {
    return jsonError("Enter a name and upload one to four valid reference photos.", 400);
  }
  const now = new Date();
  const document = { _id: new ObjectId(), ownerId: new ObjectId(user.id), name,
    references: input.references, analysis: input.analysis, createdAt: now, updatedAt: now };
  const styles = await getStylesCollection();
  if (await styles.countDocuments({ ownerId: document.ownerId }) >= 40) {
    return jsonError("You can save up to 40 styles. Delete one to add another.", 409);
  }
  await styles.insertOne(document);
  return NextResponse.json({ id: document._id.toString() }, { status: 201 });
};
