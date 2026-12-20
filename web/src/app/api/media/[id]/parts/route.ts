import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getMediaCollection } from "@/server/mongodb";
import {
  toObjectId,
  MEDIA_UPLOAD_PART_SIZE_BYTES,
  validateUploadPartNumbers,
} from "@/server/media";
import { createUploadPartUrl, listUploadedParts } from "@/server/storage";
import { isAllowedPhotoFile } from "@/core/formats/photoUpload";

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

  if (!isAllowedPhotoFile(mediaDocument)) {
    return jsonError("Only photo uploads can be continued.", 400);
  }

  const uploadId = mediaDocument.multipartUploadId;
  const partNumbers = validateUploadPartNumbers(
    (bodyResult.body as { partNumbers?: unknown }).partNumbers,
    mediaDocument.size
  );

  if (!partNumbers) {
    return jsonError("Invalid upload part request.", 400);
  }

  try {
    const [existingParts, signedParts] = await Promise.all([
      listUploadedParts({
        objectKey: mediaDocument.objectKey,
        uploadId,
      }),
      Promise.all(
        partNumbers.map(async (partNumber) => ({
          partNumber,
          uploadUrl: await createUploadPartUrl({
            objectKey: mediaDocument.objectKey,
            partNumber,
            uploadId,
            size: Math.min(
              MEDIA_UPLOAD_PART_SIZE_BYTES,
              mediaDocument.size - (partNumber - 1) * MEDIA_UPLOAD_PART_SIZE_BYTES
            ),
          }),
        }))
      ),
    ]);

    return NextResponse.json({
      existingParts,
      parts: signedParts,
    });
  } catch (error) {
    console.error(error);
    return jsonError("Unable to prepare upload parts.", 500);
  }
};
