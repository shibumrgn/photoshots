import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getMediaCollection, getStylesCollection } from "@/server/mongodb";
import { deleteObject } from "@/server/storage";
import { releaseStorage } from "@/server/quota";

export const runtime = "nodejs";

export const DELETE = async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return jsonError("Style not found.", 404);
  const styles = await getStylesCollection();
  const ownerId = new ObjectId(user.id);
  const style = await styles.findOne({ _id: new ObjectId(id), ownerId });
  if (!style) return jsonError("Style not found.", 404);
  if (style.mediaIds?.length) {
    const media = await getMediaCollection();
    for (const mediaId of style.mediaIds) {
      const reference = await media.findOne({ _id: mediaId, ownerId, kind: "style-reference" });
      if (!reference) continue;
      try {
        await deleteObject(reference.objectKey);
        if (reference.processing?.outputObjectKey) await deleteObject(reference.processing.outputObjectKey);
      } catch (error) {
        console.error(error);
        return jsonError("Unable to delete reference photo from storage.", 500);
      }
      const deleted = await media.deleteOne({ _id: mediaId, ownerId, kind: "style-reference" });
      if (deleted.deletedCount) await releaseStorage(ownerId, reference.size);
    }
  }
  const result = await styles.deleteOne({ _id: style._id, ownerId });
  if (!result.deletedCount) return jsonError("Style not found.", 404);
  return new NextResponse(null, { status: 204 });
};
