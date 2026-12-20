import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getAlbumsCollection, getMediaCollection } from "@/server/mongodb";
import {
  createObjectKey,
  formatBytes,
  MEDIA_UPLOAD_PART_SIZE_BYTES,
  toPublicMedia,
  toObjectId,
  validateUploadRequest,
} from "@/server/media";
import { abortMultipartUpload, createMultipartUpload } from "@/server/storage";
import { releaseStorage, reserveStorage } from "@/server/quota";

export const runtime = "nodejs";

export const POST = async (request: NextRequest) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const upload = validateUploadRequest(bodyResult.body);

  if (!upload) {
    return jsonError(
      "Upload must include a supported photo file and size up to 1 GB.",
      400
    );
  }

  try {
    const media = await getMediaCollection();
    const ownerId = new ObjectId(user.id);
    const rawBody = bodyResult.body as { albumId?: unknown };
    const referenceUpload = (bodyResult.body as { kind?: unknown }).kind === "style-reference";
    if ((bodyResult.body as { kind?: unknown }).kind !== undefined && !referenceUpload) return jsonError("Invalid photo purpose.", 400);
    if (referenceUpload && (rawBody.albumId !== undefined || upload.size > 100 * 1024 * 1024)) return jsonError("Reference photos must be at most 100 MB and cannot be placed in a folder.", 400);
    const albumId =
      typeof rawBody.albumId === "string" ? toObjectId(rawBody.albumId) : null;
    const albums = await getAlbumsCollection();

    if (albumId) {
      const album = await albums.findOne({ _id: albumId, ownerId });

      if (!album) {
        return jsonError("Album not found.", 404);
      }
    }
    if (!(await reserveStorage(ownerId, upload.size))) {
      return jsonError(
        `Storage limit exceeded. Your limit is ${formatBytes(
          user.storageLimitBytes
        )}.`,
        413
      );
    }

    const now = new Date();
    const mediaId = new ObjectId();
    const objectKey = createObjectKey({
      fileName: upload.fileName,
      mediaId,
      user,
    });
    let multipartUploadId: string;
    try {
      multipartUploadId = await createMultipartUpload({
        contentType: upload.contentType,
        objectKey,
      });
    } catch (error) {
      await releaseStorage(ownerId, upload.size);
      throw error;
    }
    const mediaDocument = {
      _id: mediaId,
      ownerId,
      ...(referenceUpload ? { kind: "style-reference" as const } : {}),
      ownerEmail: user.email,
      ...(albumId ? { albumId } : {}),
      fileName: upload.fileName,
      contentType: upload.contentType,
      size: upload.size,
      objectKey,
      multipartUploadId,
      partSize: MEDIA_UPLOAD_PART_SIZE_BYTES,
      status: "pending" as const,
      sharedWith: [],
      createdAt: now,
      updatedAt: now,
    };

    try {
      await media.insertOne(mediaDocument);
    } catch (error) {
      await abortMultipartUpload({
        objectKey,
        uploadId: multipartUploadId,
      }).catch(console.error);
      await releaseStorage(ownerId, upload.size);
      throw error;
    }

    return NextResponse.json(
      {
        media: toPublicMedia(mediaDocument),
        partSize: MEDIA_UPLOAD_PART_SIZE_BYTES,
        uploadId: multipartUploadId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(error);
    return jsonError("Unable to create upload.", 500);
  }
};
