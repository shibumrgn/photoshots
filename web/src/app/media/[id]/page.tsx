import { ObjectId } from "mongodb";
import { notFound, redirect } from "next/navigation";
import React from "react";
import MediaViewer from "@/components/media/MediaViewer";
import { getCurrentUser } from "@/server/auth";
import { getAlbumsCollection, getMediaCollection } from "@/server/mongodb";
import { toObjectId, toPublicMedia } from "@/server/media";

type MediaViewerPageProps = {
  params: Promise<{
    id: string;
  }>;
};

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
    notFound();
  }

  return <MediaViewer media={toPublicMedia(mediaDocument)} />;
};

export default MediaViewerPage;
