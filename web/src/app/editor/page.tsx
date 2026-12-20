import { ObjectId } from "mongodb";
import { notFound, redirect } from "next/navigation";
import PhotoEditorLayout from "@/components/editor/PhotoEditorLayout";
import { isAllowedPhotoFile } from "@/core/formats/photoUpload";
import { getCurrentUser } from "@/server/auth";
import { getMediaCollection } from "@/server/mongodb";
import { toObjectId, toPublicMedia } from "@/server/media";

type EditorPageProps = {
  searchParams: Promise<{ media?: string }>;
};

export default async function EditorPage({ searchParams }: EditorPageProps) {
  const { media: requestedId } = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    const next = requestedId ? `/editor?media=${encodeURIComponent(requestedId)}` : "/?section=media";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const mediaId = requestedId ? toObjectId(requestedId) : null;
  if (!mediaId) notFound();
  const media = await getMediaCollection();
  const document = await media.findOne({
    _id: mediaId,
    ownerId: new ObjectId(user.id),
    status: "ready",
    kind: { $ne: "style-reference" },
  });
  if (!document || !isAllowedPhotoFile(document)) notFound();

  return <PhotoEditorLayout media={toPublicMedia(document)} />;
}
