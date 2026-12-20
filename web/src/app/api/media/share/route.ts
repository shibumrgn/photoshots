import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, normalizeEmail } from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getMediaCollection, getUsersCollection } from "@/server/mongodb";
import { toObjectIds, toPublicMedia } from "@/server/media";

export const runtime = "nodejs";

const getBulkShareRequest = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as { email?: unknown; mediaIds?: unknown };
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const mediaIds = toObjectIds(body.mediaIds);

  if (!email || !mediaIds) {
    return null;
  }

  return { email, mediaIds };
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

  const bulkShare = getBulkShareRequest(bodyResult.body);

  if (!bulkShare) {
    return jsonError("Choose ready media and a registered user email.", 400);
  }

  if (bulkShare.email === user.email) {
    return jsonError("You already own this media.", 400);
  }

  const users = await getUsersCollection();
  const recipient = await users.findOne({ email: bulkShare.email });

  if (!recipient) {
    return jsonError("No registered user found for this email.", 404);
  }

  const media = await getMediaCollection();
  const ownerId = new ObjectId(user.id);
  const sharedAt = new Date();

  await media.updateMany(
    {
      _id: { $in: bulkShare.mediaIds },
      ownerId,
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
      $set: { updatedAt: sharedAt },
    }
  );

  const updatedMedia = await media
    .find({
      _id: { $in: bulkShare.mediaIds },
      ownerId,
      status: "ready",
      kind: { $ne: "style-reference" },
    })
    .sort({ createdAt: -1 })
    .toArray();

  return NextResponse.json({ media: updatedMedia.map(toPublicMedia) });
};
