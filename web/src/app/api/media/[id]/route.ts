import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getMediaCollection, getStylesCollection } from "@/server/mongodb";
import { toObjectId } from "@/server/media";
import { abortMultipartUpload, deleteObject } from "@/server/storage";
import { releaseStorage } from "@/server/quota";

export const runtime = "nodejs";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export const DELETE = async (_request: Request, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const mediaId = toObjectId((await params).id);

  if (!mediaId) {
    return jsonError("Media not found.", 404);
  }

  const media = await getMediaCollection();
  const mediaDocument = await media.findOne({
    _id: mediaId,
    ownerId: new ObjectId(user.id),
  });

  if (!mediaDocument) {
    return jsonError("Media not found.", 404);
  }

  if (mediaDocument.kind === "style-reference") {
    const styles = await getStylesCollection();
    if (await styles.countDocuments({ ownerId: mediaDocument.ownerId, mediaIds: mediaDocument._id })) {
      return jsonError("Remove this reference by deleting its style.", 409);
    }
  }

  if (mediaDocument.status === "ready") {
    try {
      await deleteObject(mediaDocument.objectKey);
      if (mediaDocument.processing?.outputObjectKey) await deleteObject(mediaDocument.processing.outputObjectKey);
    } catch (error) {
      console.error(error);
      return jsonError("Unable to delete media from storage.", 500);
    }
  } else if (mediaDocument.multipartUploadId) {
    try {
      await abortMultipartUpload({
        objectKey: mediaDocument.objectKey,
        uploadId: mediaDocument.multipartUploadId,
      });
    } catch (error) {
      console.error(error);
      return jsonError("Unable to abort media upload.", 500);
    }
  }

  const deleted = await media.deleteOne({
    _id: mediaDocument._id,
    ownerId: mediaDocument.ownerId,
  });
  if (deleted.deletedCount) {
    await releaseStorage(mediaDocument.ownerId, mediaDocument.size);
  }

  return NextResponse.json({ ok: true });
};
