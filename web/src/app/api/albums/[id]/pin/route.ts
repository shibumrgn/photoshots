import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, toPublicUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getAlbumsCollection, getUsersCollection } from "@/server/mongodb";
import { toObjectId } from "@/server/media";

export const runtime = "nodejs";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

const getPinnedValue = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as { pinned?: unknown };

  return typeof body.pinned === "boolean" ? body.pinned : null;
};

export const POST = async (request: NextRequest, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const albumId = toObjectId((await params).id);

  if (!albumId) {
    return jsonError("Folder not found.", 404);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const pinned = getPinnedValue(bodyResult.body);

  if (pinned === null) {
    return jsonError("Pin request must include pinned true or false.", 400);
  }

  const userId = new ObjectId(user.id);
  const albums = await getAlbumsCollection();
  const album = await albums.findOne({
    _id: albumId,
    $or: [{ ownerId: userId }, { "sharedWith.userId": userId }],
  });

  if (!album) {
    return jsonError("Folder not found.", 404);
  }

  const users = await getUsersCollection();
  const updatedUser = await users.findOneAndUpdate(
    { _id: userId },
    pinned
      ? {
          $addToSet: { pinnedAlbumIds: albumId },
          $set: { updatedAt: new Date() },
        }
      : {
          $pull: { pinnedAlbumIds: albumId },
          $set: { updatedAt: new Date() },
        },
    { returnDocument: "after" }
  );

  if (!updatedUser) {
    return jsonError("Not authenticated.", 401);
  }

  return NextResponse.json({ user: toPublicUser(updatedUser) });
};
