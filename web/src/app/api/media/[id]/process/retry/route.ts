import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getMediaCollection } from "@/server/mongodb";
import { toObjectId, toPublicMedia } from "@/server/media";
import { backgroundConfigured, submitPhotoJob } from "@/server/background";
import { DEFAULT_RAW_PROFILE, DEFAULT_STANDARD_PROFILE } from "@photoshots/contracts";

export const runtime = "nodejs";

export const POST = async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  const id = toObjectId((await params).id);
  if (!id) return jsonError("Media not found.", 404);
  if (!backgroundConfigured()) return jsonError("Background processing is unavailable.", 503);
  const media = await getMediaCollection();
  const previous = await media.findOne({ _id: id, ownerId: new ObjectId(user.id), status: "ready", "processing.state": "failed" });
  if (!previous?.processing) return jsonError("Failed processing job not found.", 404);
  if (previous.processing.profileId !== DEFAULT_RAW_PROFILE && previous.processing.profileId !== DEFAULT_STANDARD_PROFILE) return jsonError("Processing profile is no longer available.", 409);
  const generation = previous.processing.generation + 1;
  const updated = await media.findOneAndUpdate(
    { _id: id, ownerId: new ObjectId(user.id), status: "ready", "processing.state": "failed", "processing.generation": previous.processing.generation },
    { $set: { processing: { state: "queued", generation, profileId: previous.processing.profileId, outputFormat: "jpeg", queuedAt: new Date(), updatedAt: new Date() } } },
    { returnDocument: "after" },
  );
  if (!updated) return jsonError("Processing status changed. Refresh and retry.", 409);
  try { await submitPhotoJob(id.toString(), generation, previous.processing.profileId); }
  catch (error) { console.error("Photo retry submission deferred", id.toString(), error); }
  return NextResponse.json({ media: toPublicMedia(updated) });
};
