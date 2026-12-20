import { ObjectId } from "mongodb";
import { DEFAULT_STORAGE_LIMIT_BYTES } from "./auth";
import { getMediaCollection, getUsersCollection } from "./mongodb";

export const reserveStorage = async (userId: ObjectId, size: number) => {
  const users = await getUsersCollection();
  const media = await getMediaCollection();
  const usage = await media.aggregate<{ totalSize: number }>([
    { $match: { ownerId: userId } },
    { $group: { _id: null, totalSize: { $sum: "$size" } } },
  ]).toArray();

  await users.updateOne(
    { _id: userId, storageAllocatedBytes: { $exists: false } },
    { $set: { storageAllocatedBytes: usage[0]?.totalSize ?? 0 } }
  );

  const reserved = await users.findOneAndUpdate(
    {
      _id: userId,
      $expr: {
        $lte: [
          { $add: ["$storageAllocatedBytes", size] },
          { $ifNull: ["$storageLimitBytes", DEFAULT_STORAGE_LIMIT_BYTES] },
        ],
      },
    },
    { $inc: { storageAllocatedBytes: size } },
    { returnDocument: "after" }
  );
  return Boolean(reserved);
};

export const releaseStorage = async (userId: ObjectId, size: number) => {
  if (size <= 0) return;
  const users = await getUsersCollection();
  await users.updateOne(
    { _id: userId, storageAllocatedBytes: { $exists: true } },
    { $inc: { storageAllocatedBytes: -size } }
  );
};
