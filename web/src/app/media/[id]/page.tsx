import { ObjectId, type Filter } from "mongodb";
import { notFound, redirect } from "next/navigation";
import React from "react";
import MediaViewer from "@/components/media/MediaViewer";
import { getCurrentUser } from "@/server/auth";
import { getAlbumsCollection, getMediaCollection, type MediaDocument } from "@/server/mongodb";
import { toObjectId, toPublicMedia } from "@/server/media";

type MediaViewerPageProps = {
  params: Promise<{
    id: string;
  }>;
};

const RAW_EXTENSIONS = new Set(["arw", "cr2", "cr3", "dng", "nef", "orf", "raf", "raw", "rw2"]);
const isPhoto = (item: MediaDocument) =>
  item.contentType.startsWith("image/") || RAW_EXTENSIONS.has(item.fileName.split(".").pop()?.toLowerCase() ?? "");

const MediaViewerPage = async ({ params }: MediaViewerPageProps) => {
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/login?next=/media/${encodeURIComponent((await params).id)}`);
  }

  const mediaId = toObjectId((await params).id);

  if (!mediaId) {
    notFound();
  }

  const userId = new ObjectId(user.id);
  const media = await getMediaCollection();
  let mediaDocument = await media.findOne({
    _id: mediaId,
    status: "ready",
    kind: { $ne: "style-reference" },
    $or: [{ ownerId: userId }, { "sharedWith.userId": userId }],
  });

  if (!mediaDocument) {
    const candidate = await media.findOne({
      _id: mediaId,
      status: "ready",
      kind: { $ne: "style-reference" },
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
    notFound();
  }

  const scopeFilter: Filter<MediaDocument> = { status: "ready", kind: { $ne: "style-reference" } };
  if (mediaDocument.albumId) {
    scopeFilter.albumId = mediaDocument.albumId;
    const sharedAlbum = await (await getAlbumsCollection()).findOne({
      _id: mediaDocument.albumId,
      "sharedWith.userId": userId,
    });
    if (!sharedAlbum && !mediaDocument.ownerId.equals(userId)) {
      scopeFilter["sharedWith.userId"] = userId;
    }
  } else {
    scopeFilter.albumId = { $exists: false };
    if (mediaDocument.ownerId.equals(userId)) {
      scopeFilter.ownerId = userId;
    } else {
      scopeFilter.ownerId = mediaDocument.ownerId;
      scopeFilter["sharedWith.userId"] = userId;
    }
  }

  const photos = (await media.find(scopeFilter, {
    projection: { _id: 1, fileName: 1, contentType: 1, createdAt: 1 },
  }).sort({ createdAt: -1, _id: -1 }).toArray()).filter(isPhoto);
  const currentIndex = photos.findIndex((photo) => photo._id.equals(mediaDocument._id));
  const previous = currentIndex > 0 ? photos[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < photos.length - 1 ? photos[currentIndex + 1] : null;

  return <MediaViewer
    media={toPublicMedia(mediaDocument)}
    currentUserId={user.id}
    previousPhotoId={previous?._id.toString()}
    nextPhotoId={next?._id.toString()}
    position={currentIndex >= 0 ? currentIndex + 1 : 0}
    photoCount={photos.length}
  />;
};

export default MediaViewerPage;
