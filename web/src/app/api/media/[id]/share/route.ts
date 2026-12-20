import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, normalizeEmail } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { sendMediaShareEmail } from "@/server/email";
import { hasEmailService } from "@/server/config";
import { getMediaCollection, getUsersCollection } from "@/server/mongodb";
import { toObjectId, toPublicMedia } from "@/server/media";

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

const getShareRecipient = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as { email?: unknown; userId?: unknown };
  const email =
    typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const userId = typeof body.userId === "string" ? body.userId : "";

  if (email) {
    return { email };
  }

  if (ObjectId.isValid(userId)) {
    return { userId: new ObjectId(userId) };
  }

  return null;
};

export const POST = async (request: NextRequest, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const mediaId = toObjectId((await params).id);

  if (!mediaId) {
    return jsonError("Media not found.", 404);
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
    return jsonError("You already own this media.", 400);
  }

  const users = await getUsersCollection();
  const recipient = await users.findOne({ email: shareEmail });

  if (!recipient) {
    return jsonError("No registered user found for this email.", 404);
  }

  const media = await getMediaCollection();
  const sharedAt = new Date();
  const updatedMedia = await media.findOneAndUpdate(
    {
      _id: mediaId,
      ownerId: new ObjectId(user.id),
      status: "ready",
      kind: { $ne: "style-reference" },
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
      $set: {
        updatedAt: sharedAt,
      },
    },
    { returnDocument: "after" }
  );

  if (updatedMedia) {
    const mediaUrl = new URL(
      `/media/${updatedMedia._id.toString()}`,
      request.nextUrl.origin
    ).toString();

    if (hasEmailService()) {
      try {
        await sendMediaShareEmail({
          email: recipient.email,
          fileName: updatedMedia.fileName,
          ownerEmail: user.email,
          mediaUrl,
        });
      } catch (error) {
        await media.updateOne(
          { _id: updatedMedia._id, ownerId: new ObjectId(user.id) },
          {
            $pull: { sharedWith: { userId: recipient._id } },
            $set: { updatedAt: new Date() },
          }
        );
        console.error(error);
        return jsonError("Unable to send media share notification.", 500);
      }
    }

    return NextResponse.json({ media: toPublicMedia(updatedMedia) });
  }

  const existingMedia = await media.findOne({
    _id: mediaId,
    ownerId: new ObjectId(user.id),
    status: "ready",
    kind: { $ne: "style-reference" },
  });

  if (!existingMedia) {
    return jsonError("Media not found.", 404);
  }

  return NextResponse.json({ media: toPublicMedia(existingMedia) });
};

export const DELETE = async (request: NextRequest, { params }: RouteParams) => {
  const user = await getCurrentUser();

  if (!user) {
    return jsonError("Not authenticated.", 401);
  }

  const mediaId = toObjectId((await params).id);

  if (!mediaId) {
    return jsonError("Media not found.", 404);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const recipient = getShareRecipient(bodyResult.body);

  if (!recipient) {
    return jsonError("Choose a shared user to revoke.", 400);
  }

  const media = await getMediaCollection();
  const updatedMedia = await media.findOneAndUpdate(
    {
      _id: mediaId,
      ownerId: new ObjectId(user.id),
      kind: { $ne: "style-reference" },
    },
    {
      $pull: {
        sharedWith: recipient,
      },
      $set: {
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!updatedMedia) {
    return jsonError("Media not found.", 404);
  }

  return NextResponse.json({ media: toPublicMedia(updatedMedia) });
};
