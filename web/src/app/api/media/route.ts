import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import {
  getAlbumsCollection,
  getMediaCollection,
  getUsersCollection,
} from "@/server/mongodb";
import { toPublicAlbum, toPublicMedia } from "@/server/media";

export const runtime = "nodejs";

export const GET = async () => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const media = await getMediaCollection();
  const albums = await getAlbumsCollection();
  const users = await getUsersCollection();
  const userId = new ObjectId(user.id);
  const [owned, directShared, ownedAlbums, sharedAlbums, userDocument] =
    await Promise.all([
    media.find({ ownerId: userId, kind: { $ne: "style-reference" } }).sort({ createdAt: -1 }).toArray(),
    media
      .find({
        ownerId: { $ne: userId },
        kind: { $ne: "style-reference" },
        "sharedWith.userId": userId,
        status: "ready",
      })
      .sort({ createdAt: -1 })
      .toArray(),
    albums.find({ ownerId: userId }).sort({ createdAt: -1 }).toArray(),
    albums
      .find({ ownerId: { $ne: userId }, "sharedWith.userId": userId })
      .sort({ createdAt: -1 })
      .toArray(),
    users.findOne({ _id: userId }),
  ]);
  const sharedAlbumIds = sharedAlbums.map((album) => album._id);
  const albumShared =
    sharedAlbumIds.length > 0
      ? await media
          .find({
            albumId: { $in: sharedAlbumIds },
            kind: { $ne: "style-reference" },
            status: "ready",
          })
          .sort({ createdAt: -1 })
          .toArray()
      : [];
  const sharedById = new Map(
    [...directShared, ...albumShared].map((item) => [item._id.toString(), item])
  );

  return NextResponse.json({
    owned: owned.map(toPublicMedia),
    shared: Array.from(sharedById.values()).map(toPublicMedia),
    albums: {
      owned: ownedAlbums.map(toPublicAlbum),
      shared: sharedAlbums.map(toPublicAlbum),
    },
    pinnedAlbumIds: userDocument?.pinnedAlbumIds?.map((id) => id.toString()) ?? [],
  });
};
