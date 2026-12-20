import { MongoServerError, ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getMediaCollection, getStylesCollection } from "@/server/mongodb";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 10_000;

export const GET = async () => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  const ownerId = new ObjectId(user.id);
  const styles = await getStylesCollection();
  const items = await styles.find({ ownerId }).sort({ createdAt: -1 }).limit(40).toArray();
  const ids = items.flatMap((item) => item.mediaIds ?? []);
  const media = ids.length ? await (await getMediaCollection()).find({ _id: { $in: ids }, ownerId, kind: "style-reference" }).toArray() : [];
  const mediaById = new Map(media.map((item) => [item._id.toString(), item]));
  return NextResponse.json({ styles: items.map((item) => {
    const reference = item.mediaIds?.[0] ? mediaById.get(item.mediaIds[0].toString()) : null;
    return {
      id: item._id.toString(),
      name: item.name,
      referenceCount: item.mediaIds?.length ?? item.references?.length ?? 0,
      preview: item.references?.[0]?.preview,
      media: reference ? { id: reference._id.toString(), fileName: reference.fileName, status: reference.status, processing: reference.processing ? { state: reference.processing.state, generation: reference.processing.generation } : undefined } : undefined,
    };
  }) }, { headers: { "Cache-Control": "private, no-store" } });
};

export const POST = async (request: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) return jsonError("Request body must be JSON.", 415);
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
      return jsonError("Style request is too large.", 413);
    }
    chunks.push(value);
  }
  let body: unknown;
  try { body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))); }
  catch { return jsonError("Invalid JSON body.", 400); }
  if (!body || typeof body !== "object") return jsonError("Invalid style.", 400);
  const input = body as { name?: unknown; mediaIds?: unknown };
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  const mediaIds = Array.isArray(input.mediaIds) ? input.mediaIds : [];
  if (!name || name.length > 100 || mediaIds.length < 1 || mediaIds.length > 4 ||
    !mediaIds.every((id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id)) ||
    new Set(mediaIds).size !== mediaIds.length) return jsonError("Name the style and upload one to four reference photos.", 400);
  const ownerId = new ObjectId(user.id);
  const ids = mediaIds.map((id: string) => new ObjectId(id));
  const media = await getMediaCollection();
  if (await media.countDocuments({ _id: { $in: ids }, ownerId, kind: "style-reference", status: "ready" }) !== ids.length) return jsonError("Reference photos were not found.", 404);
  const styles = await getStylesCollection();
  if (await styles.countDocuments({ ownerId }) >= 40) return jsonError("You can save up to 40 styles. Delete one to add another.", 409);
  if (await styles.countDocuments({ ownerId, mediaIds: { $in: ids } })) return jsonError("A reference photo already belongs to a style.", 409);
  const now = new Date();
  const document = { _id: new ObjectId(), ownerId, name, mediaIds: ids, createdAt: now, updatedAt: now };
  try {
    await styles.insertOne(document);
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return jsonError("A reference photo already belongs to a style.", 409);
    throw error;
  }
  return NextResponse.json({ id: document._id.toString() }, { status: 201 });
};
