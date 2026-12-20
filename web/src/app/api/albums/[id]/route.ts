import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getAlbumsCollection, getMediaCollection } from "@/server/mongodb";
import {
  toObjectId,
  toPublicAlbum,
  toPublicMedia,
  validateAlbumName,
} from "@/server/media";
import { abortMultipartUpload, deleteObject } from "@/server/storage";
import { releaseStorage } from "@/server/quota";

export const runtime = "nodejs";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export const GET = async (_request: Request, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const albumId = toObjectId((await params).id);

  if (!albumId) {
    return jsonError("Album not found.", 404);
  }

  const userId = new ObjectId(user.id);
  const albums = await getAlbumsCollection();
  const album = await albums.findOne({
    _id: albumId,
    $or: [{ ownerId: userId }, { "sharedWith.userId": userId }],
  });

  if (!album) {
    return jsonError("Album not found.", 404);
  }

  const media = await getMediaCollection();
  const mediaItems = await media
    .find({
      albumId,
      ...(album.ownerId.equals(userId) ? {} : { status: "ready" }),
    })
    .sort({ createdAt: -1 })
    .toArray();

  return NextResponse.json({
    album: toPublicAlbum(album),
    media: mediaItems.map(toPublicMedia),
  });
};

export const PATCH = async (request: NextRequest, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const albumId = toObjectId((await params).id);

  if (!albumId) {
    return jsonError("Album not found.", 404);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const name = validateAlbumName((bodyResult.body as { name?: unknown }).name);

  if (!name) {
    return jsonError("Enter an album name between 1 and 100 characters.", 400);
  }

  const albums = await getAlbumsCollection();
  const updatedAlbum = await albums.findOneAndUpdate(
    { _id: albumId, ownerId: new ObjectId(user.id) },
    { $set: { name, updatedAt: new Date() } },
    { returnDocument: "after" }
  );

  if (!updatedAlbum) {
    return jsonError("Album not found.", 404);
  }

  return NextResponse.json({ album: toPublicAlbum(updatedAlbum) });
};

export const DELETE = async (_request: Request, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const albumId = toObjectId((await params).id);

  if (!albumId) {
    return jsonError("Album not found.", 404);
  }

  const ownerId = new ObjectId(user.id);
  const albums = await getAlbumsCollection();
  const album = await albums.findOne({ _id: albumId, ownerId });

  if (!album) {
    return jsonError("Album not found.", 404);
  }

  const media = await getMediaCollection();
  const mediaItems = await media.find({ albumId, ownerId }).toArray();

  try {
    await Promise.all(
      mediaItems.map((item) => {
        if (item.status === "ready") {
          return deleteObject(item.objectKey);
        }

        if (item.multipartUploadId) {
          return abortMultipartUpload({
            objectKey: item.objectKey,
            uploadId: item.multipartUploadId,
          });
        }

        return Promise.resolve();
      })
    );
  } catch (error) {
    console.error(error);
    return jsonError("Unable to delete album media from storage.", 500);
  }

  for (const item of mediaItems) {
    const deleted = await media.deleteOne({ _id: item._id, albumId, ownerId });
    if (deleted.deletedCount) {
      await releaseStorage(ownerId, item.size);
    }
  }
  await albums.deleteOne({ _id: albumId, ownerId });

  return NextResponse.json({ ok: true });
};
