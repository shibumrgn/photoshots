import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getMediaCollection } from "@/server/mongodb";
import {
  toObjectId,
  toPublicMedia,
  validateCompletedUploadParts,
} from "@/server/media";
import { completeMultipartUpload } from "@/server/storage";

export const runtime = "nodejs";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export const POST = async (request: NextRequest, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const mediaId = toObjectId((await params).id);

  if (!mediaId) {
    return jsonError("Media not found.", 404);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const media = await getMediaCollection();
  const mediaDocument = await media.findOne({
    _id: mediaId,
    ownerId: new ObjectId(user.id),
    status: "pending",
  });

  if (!mediaDocument || !mediaDocument.multipartUploadId) {
    return jsonError("Media not found.", 404);
  }

  const parts = validateCompletedUploadParts(
    (bodyResult.body as { parts?: unknown }).parts,
    mediaDocument.size
  );

  if (!parts) {
    return jsonError("Upload completion requires every uploaded part ETag.", 400);
  }

  try {
    await completeMultipartUpload({
      objectKey: mediaDocument.objectKey,
      parts,
      uploadId: mediaDocument.multipartUploadId,
    });
  } catch (error) {
    console.error(error);
    return jsonError("Unable to complete media upload.", 500);
  }

  const updatedMedia = await media.findOneAndUpdate(
    {
      _id: mediaId,
      ownerId: new ObjectId(user.id),
    },
    {
      $set: {
        status: "ready",
        updatedAt: new Date(),
      },
      $unset: {
        multipartUploadId: "",
      },
    },
    { returnDocument: "after" }
  );

  if (!updatedMedia) {
    return jsonError("Media not found.", 404);
  }

  return NextResponse.json({ media: toPublicMedia(updatedMedia) });
};
