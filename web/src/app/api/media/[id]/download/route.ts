import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getAlbumsCollection, getMediaCollection } from "@/server/mongodb";
import { toObjectId } from "@/server/media";
import { createDownloadUrl } from "@/server/storage";

export const runtime = "nodejs";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export const GET = async (request: Request, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const mediaId = toObjectId((await params).id);

  if (!mediaId) {
    return jsonError("Media not found.", 404);
  }

  const userId = new ObjectId(user.id);
  const media = await getMediaCollection();
  let mediaDocument = await media.findOne({
    _id: mediaId,
    status: "ready",
    $or: [{ ownerId: userId }, { "sharedWith.userId": userId }],
  });

  if (!mediaDocument) {
    const candidate = await media.findOne({
      _id: mediaId,
      status: "ready",
    });

    if (candidate?.albumId) {
      const albums = await getAlbumsCollection();
      const album = await albums.findOne({
        _id: candidate.albumId,
        "sharedWith.userId": userId,
      });

      if (album) {
        mediaDocument = candidate;
      }
    }
  }

  if (!mediaDocument) {
    return jsonError("Media not found.", 404);
  }

  const variant = new URL(request.url).searchParams.get("variant");
  if (variant && variant !== "processed") return jsonError("Invalid image variant.", 400);
  if (variant === "processed" && (mediaDocument.processing?.state !== "ready" || !mediaDocument.processing.outputObjectKey)) {
    return jsonError("Processed image is not ready.", 404);
  }
  return NextResponse.json({ downloadUrl: await createDownloadUrl(
    variant === "processed" ? mediaDocument.processing!.outputObjectKey! : mediaDocument.objectKey
  ) });
};
