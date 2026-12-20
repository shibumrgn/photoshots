import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, normalizeEmail } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { sendAlbumShareEmail } from "@/server/email";
import { hasEmailService } from "@/server/config";
import { getAlbumsCollection, getUsersCollection } from "@/server/mongodb";
import { toObjectId, toPublicAlbum } from "@/server/media";

export const runtime = "nodejs";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

const getShareEmail = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return "";
  }

  const body = value as { email?: unknown };

  return typeof body.email === "string" ? normalizeEmail(body.email) : "";
};

export const POST = async (request: NextRequest, { params }: RouteParams) => {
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

  const shareEmail = getShareEmail(bodyResult.body);

  if (!shareEmail) {
    return jsonError("Enter a registered user email.", 400);
  }

  if (shareEmail === user.email) {
    return jsonError("You already own this album.", 400);
  }

  const users = await getUsersCollection();
  const recipient = await users.findOne({ email: shareEmail });

  if (!recipient) {
    return jsonError("No registered user found for this email.", 404);
  }

  const albums = await getAlbumsCollection();
  const sharedAt = new Date();
  const updatedAlbum = await albums.findOneAndUpdate(
    {
      _id: albumId,
      ownerId: new ObjectId(user.id),
      "sharedWith.userId": { $ne: recipient._id },
    },
    {
      $push: {
        sharedWith: {
          userId: recipient._id,
          email: recipient.email,
          sharedAt,
        },
      },
      $set: { updatedAt: sharedAt },
    },
    { returnDocument: "after" }
  );

  if (updatedAlbum) {
    const albumUrl = new URL(
      `/?section=media&album=${updatedAlbum._id.toString()}`,
      request.nextUrl.origin
    ).toString();

    if (hasEmailService()) {
      try {
        await sendAlbumShareEmail({
          albumName: updatedAlbum.name,
          albumUrl,
          email: recipient.email,
          ownerEmail: user.email,
        });
      } catch (error) {
        await albums.updateOne(
          { _id: updatedAlbum._id, ownerId: new ObjectId(user.id) },
          {
            $pull: { sharedWith: { userId: recipient._id } },
            $set: { updatedAt: new Date() },
          }
        );
        console.error(error);
        return jsonError("Unable to send album share notification.", 500);
      }
    }

    return NextResponse.json({ album: toPublicAlbum(updatedAlbum) });
  }

  const existingAlbum = await albums.findOne({
    _id: albumId,
    ownerId: new ObjectId(user.id),
  });

  if (!existingAlbum) {
    return jsonError("Album not found.", 404);
  }

  return NextResponse.json({ album: toPublicAlbum(existingAlbum) });
};

export const DELETE = async (request: NextRequest, { params }: RouteParams) => {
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

  const shareEmail = getShareEmail(bodyResult.body);

  if (!shareEmail) {
    return jsonError("Choose a shared user to revoke.", 400);
  }

  const albums = await getAlbumsCollection();
  const updatedAlbum = await albums.findOneAndUpdate(
    { _id: albumId, ownerId: new ObjectId(user.id) },
    {
      $pull: { sharedWith: { email: shareEmail } },
      $set: { updatedAt: new Date() },
    },
    { returnDocument: "after" }
  );

  if (!updatedAlbum) {
    return jsonError("Album not found.", 404);
  }

  return NextResponse.json({ album: toPublicAlbum(updatedAlbum) });
};
