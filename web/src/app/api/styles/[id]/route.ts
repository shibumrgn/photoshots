import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth";
import { jsonError } from "@/server/api";
import { getStylesCollection } from "@/server/mongodb";

export const runtime = "nodejs";

export const DELETE = async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const user = await getCurrentUser();
  if (!user) return jsonError("Not authenticated.", 401);
  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return jsonError("Style not found.", 404);
  const styles = await getStylesCollection();
  const result = await styles.deleteOne({ _id: new ObjectId(id), ownerId: new ObjectId(user.id) });
  if (!result.deletedCount) return jsonError("Style not found.", 404);
  return new NextResponse(null, { status: 204 });
};
