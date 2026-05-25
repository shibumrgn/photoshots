import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getAlbumsCollection } from "@/server/mongodb";
import { toPublicAlbum, validateAlbumName } from "@/server/media";

export const runtime = "nodejs";

export const GET = async () => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const albums = await getAlbumsCollection();
  const userId = new ObjectId(user.id);
  const [owned, shared] = await Promise.all([
    albums.find({ ownerId: userId }).sort({ createdAt: -1 }).toArray(),
    albums
      .find({ ownerId: { $ne: userId }, "sharedWith.userId": userId })
      .sort({ createdAt: -1 })
      .toArray(),
  ]);

  return NextResponse.json({
    owned: owned.map(toPublicAlbum),
    shared: shared.map(toPublicAlbum),
  });
};

export const POST = async (request: NextRequest) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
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
  const now = new Date();
  const album = {
    _id: new ObjectId(),
    ownerId: new ObjectId(user.id),
    ownerEmail: user.email,
    name,
    sharedWith: [],
    createdAt: now,
    updatedAt: now,
  };

  await albums.insertOne(album);

  return NextResponse.json({ album: toPublicAlbum(album) }, { status: 201 });
};
