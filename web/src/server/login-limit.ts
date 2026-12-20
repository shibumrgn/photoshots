import { createHash } from "crypto";
import { getLoginAttemptsCollection } from "./mongodb";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

const attemptKey = (email: string) =>
  createHash("sha256").update(email).digest("hex");

export const recordLoginAttempt = async (email: string) => {
  const attempts = await getLoginAttemptsCollection();
  const now = new Date();
  const windowThreshold = new Date(now.getTime() - WINDOW_MS);
  const result = await attempts.findOneAndUpdate(
    { _id: attemptKey(email) },
    [
      {
        $set: {
          attempts: {
            $cond: [
              { $lte: ["$windowStartedAt", windowThreshold] },
              1,
              { $add: [{ $ifNull: ["$attempts", 0] }, 1] },
            ],
          },
          windowStartedAt: {
            $cond: [
              { $lte: ["$windowStartedAt", windowThreshold] },
              now,
              { $ifNull: ["$windowStartedAt", now] },
            ],
          },
          expiresAt: new Date(now.getTime() + WINDOW_MS),
        },
      },
    ],
    { upsert: true, returnDocument: "after" }
  );
  return (result?.attempts ?? MAX_ATTEMPTS + 1) <= MAX_ATTEMPTS;
};

export const clearLoginAttempts = async (email: string) => {
  const attempts = await getLoginAttemptsCollection();
  await attempts.deleteOne({ _id: attemptKey(email) });
};
