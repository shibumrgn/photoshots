import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getMediaCollection } from "@/server/mongodb";
import {
  toObjectId,
  toPublicMedia,
  MAX_MEDIA_SIZE_BYTES,
  validateCompletedUploadParts,
} from "@/server/media";
import { completeMultipartUpload, deleteObject, getObjectHeader, getObjectSize } from "@/server/storage";
import { releaseStorage } from "@/server/quota";
import { isAllowedPhotoFile } from "@/core/formats/photoUpload";
import { isPhotoSignature } from "@/core/formats/photoSignature";
import { DEFAULT_RAW_PROFILE, DEFAULT_STANDARD_PROFILE } from "@photoshots/contracts";
import { backgroundConfigured, submitPhotoJob } from "@/server/background";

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
    return jsonError("Only photo uploads can be completed.", 400);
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
    // Completion may have succeeded even if its response was lost. The size
    // check below can safely finish that request on retry.
    try {
      await getObjectSize(mediaDocument.objectKey);
    } catch {
      console.error(error);
      return jsonError("Unable to complete media upload.", 500);
    }
  }

  let actualSize: number | undefined;
  try {
    actualSize = await getObjectSize(mediaDocument.objectKey);
  } catch (error) {
    console.error(error);
    return jsonError("Unable to verify media upload size.", 500);
  }

  let validPhoto = false;
  if (actualSize === mediaDocument.size && actualSize <= MAX_MEDIA_SIZE_BYTES) {
    try { validPhoto = isPhotoSignature(mediaDocument.fileName, await getObjectHeader(mediaDocument.objectKey)); }
    catch (error) { console.error(error); return jsonError("Unable to verify photo format.", 500); }
  }
  if (!validPhoto) {
    try {
      await deleteObject(mediaDocument.objectKey);
      const deleted = await media.deleteOne({
        _id: mediaId,
        ownerId: new ObjectId(user.id),
        status: "pending",
      });
      if (deleted.deletedCount) {
        await releaseStorage(new ObjectId(user.id), mediaDocument.size);
      }
    } catch (error) {
      console.error(error);
      return jsonError("Unable to clean up invalid media upload.", 500);
    }
    return jsonError("Uploaded content is not a valid photo of the declared format.", 400);
  }

  const raw = /\.(arw|cr2|cr3|dng|nef|orf|raf|raw|rw2)$/i.test(mediaDocument.fileName);
  const processing = {
    state: "queued" as const,
    generation: 1,
    profileId: raw ? DEFAULT_RAW_PROFILE : DEFAULT_STANDARD_PROFILE,
    outputFormat: "jpeg" as const,
    queuedAt: new Date(),
    updatedAt: new Date(),
  };
  const updatedMedia = await media.findOneAndUpdate(
    {
      _id: mediaId,
      ownerId: new ObjectId(user.id),
      status: "pending",
    },
    {
      $set: {
        status: "ready",
        processing,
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

  if (backgroundConfigured()) {
    try {
      await submitPhotoJob(mediaId.toString(), processing.generation, processing.profileId);
    } catch (error) {
      // The background service reconciles queued records after an outage.
      console.error("Photo job submission deferred", mediaId.toString(), error);
    }
  }

  return NextResponse.json({ media: toPublicMedia(updatedMedia) });
};
