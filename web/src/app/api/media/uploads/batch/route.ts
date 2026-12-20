import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import {
  getAlbumsCollection,
  getMediaCollection,
  type MediaDocument,
} from "@/server/mongodb";
import {
  createObjectKey,
  formatBytes,
  MEDIA_UPLOAD_PART_SIZE_BYTES,
  toPublicAlbum,
  toPublicMedia,
  validateUploadBatchRequest,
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

  const uploadBatch = validateUploadBatchRequest(bodyResult.body);

  if (!uploadBatch) {
    return jsonError(
      "Upload batch must include 1-100 supported photo files up to 1 GB each.",
      400
    );
  }

  try {
    const media = await getMediaCollection();
    const ownerId = new ObjectId(user.id);
    const totalUploadSize = uploadBatch.files.reduce(
      (totalSize, file) => totalSize + file.size,
      0
    );
    let albumId = uploadBatch.albumId;
    let album = null;
    const albums = await getAlbumsCollection();
    const now = new Date();

    if (albumId) {
      album = await albums.findOne({ _id: albumId, ownerId });

      if (!album) {
        return jsonError("Album not found.", 404);
      }
    }

    if (!(await reserveStorage(ownerId, totalUploadSize))) {
      return jsonError(
        `Storage limit exceeded. Your limit is ${formatBytes(user.storageLimitBytes)}.`,
        413
      );
    }

    let releaseReservation = true;
    try {
      if (!albumId && uploadBatch.albumName) {
        albumId = new ObjectId();
        album = {
          _id: albumId,
          ownerId,
          ownerEmail: user.email,
          name: uploadBatch.albumName,
          sharedWith: [],
          createdAt: now,
          updatedAt: now,
        };
        await albums.insertOne(album);
      }

      const createdUploads: {
        mediaDocument: MediaDocument;
        multipartUploadId: string;
        objectKey: string;
      }[] = [];

      try {
        for (const file of uploadBatch.files) {
          const mediaId = new ObjectId();
          const objectKey = createObjectKey({
            fileName: file.fileName,
            mediaId,
            user,
          });
          const multipartUploadId = await createMultipartUpload({
            contentType: file.contentType,
            objectKey,
          });
          const mediaDocument: MediaDocument = {
            _id: mediaId,
            ownerId,
            ownerEmail: user.email,
            ...(albumId ? { albumId } : {}),
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
            objectKey,
            multipartUploadId,
            partSize: MEDIA_UPLOAD_PART_SIZE_BYTES,
            status: "pending" as const,
            sharedWith: [],
            createdAt: now,
            updatedAt: now,
          };

          createdUploads.push({ mediaDocument, multipartUploadId, objectKey });
        }

        await media.insertMany(createdUploads.map((upload) => upload.mediaDocument));
      } catch (error) {
        const abortResults = await Promise.allSettled(
          createdUploads.map((upload) =>
            abortMultipartUpload({
              objectKey: upload.objectKey,
              uploadId: upload.multipartUploadId,
            })
          )
        );
        if (abortResults.some((result) => result.status === "rejected")) {
          releaseReservation = false;
        }

        try {
          await media.deleteMany({
            _id: { $in: createdUploads.map((upload) => upload.mediaDocument._id) },
            ownerId,
          });
        } catch (cleanupError) {
          releaseReservation = false;
          console.error(cleanupError);
        }

        if (album && uploadBatch.albumName) {
          await albums.deleteOne({ _id: album._id, ownerId }).catch(console.error);
        }

        throw error;
      }

      return NextResponse.json(
        {
          album: album ? toPublicAlbum(album) : null,
          uploads: createdUploads.map((upload) => ({
            media: toPublicMedia(upload.mediaDocument),
            partSize: MEDIA_UPLOAD_PART_SIZE_BYTES,
            uploadId: upload.multipartUploadId,
          })),
        },
        { status: 201 }
      );
    } catch (error) {
      if (releaseReservation) {
        await releaseStorage(ownerId, totalUploadSize);
      }
      throw error;
    }
  } catch (error) {
    console.error(error);
    return jsonError("Unable to create upload batch.", 500);
  }
};
