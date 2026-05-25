import { ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  normalizeUserName,
  toPublicUser,
} from "@/server/auth";
import { jsonError, readJsonBody } from "@/server/api";
import { getMediaCollection, getUsersCollection } from "@/server/mongodb";
import { toPublicMedia } from "@/server/media";

export const runtime = "nodejs";

const MAX_NAME_LENGTH = 80;

const getNameFromBody = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as { name?: unknown };

  if (typeof body.name !== "string") {
    return null;
  }

  const name = normalizeUserName(body.name);

  if (!name || name.length > MAX_NAME_LENGTH) {
    return null;
  }

  return name;
};

const getAccountPayload = async (userId: ObjectId) => {
  const media = await getMediaCollection();
  const users = await getUsersCollection();
  const [userDocument, usage, sharedByMe] = await Promise.all([
    users.findOne({ _id: userId }),
    media
      .aggregate<{ totalSize: number }>([
        { $match: { ownerId: userId } },
        { $group: { _id: null, totalSize: { $sum: "$size" } } },
      ])
      .toArray(),
    media
      .find({
        ownerId: userId,
        "sharedWith.0": { $exists: true },
      })
      .sort({ updatedAt: -1 })
      .toArray(),
  ]);

  if (!userDocument) {
    return null;
  }

  const user = toPublicUser(userDocument);

  return {
    user,
    storage: {
      usedBytes: usage[0]?.totalSize ?? 0,
      limitBytes: user.storageLimitBytes,
    },
    sharedByMe: sharedByMe.map(toPublicMedia),
  };
};

export const GET = async () => {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return jsonError("Not authenticated.", 401);
  }

  const payload = await getAccountPayload(new ObjectId(currentUser.id));

  if (!payload) {
    return jsonError("Not authenticated.", 401);
  }

  return NextResponse.json(payload);
};

export const PATCH = async (request: NextRequest) => {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return jsonError("Not authenticated.", 401);
  }

  const bodyResult = await readJsonBody(request);

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const name = getNameFromBody(bodyResult.body);

  if (!name) {
    return jsonError("Enter a name between 1 and 80 characters.", 400);
  }

  const users = await getUsersCollection();
  const updatedUser = await users.findOneAndUpdate(
    { _id: new ObjectId(currentUser.id) },
    {
      $set: {
        name,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!updatedUser) {
    return jsonError("Not authenticated.", 401);
  }

  return NextResponse.json({ user: toPublicUser(updatedUser) });
};
