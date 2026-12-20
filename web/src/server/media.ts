import { ObjectId } from "mongodb";
import type {
  AlbumDocument,
  AlbumShareDocument,
  MediaDocument,
  MediaShareDocument,
} from "./mongodb";
import type { PublicUser } from "./auth";

export const MAX_MEDIA_SIZE_BYTES = 1024 * 1024 * 1024;
export const MEDIA_UPLOAD_PART_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_MEDIA_UPLOAD_BATCH_FILES = 100;

const SAFE_FILE_NAME_PATTERN = /[^a-zA-Z0-9._-]+/g;
const MEDIA_FILE_EXTENSIONS = new Set([
  "3g2",
  "3gp",
  "aac",
  "aif",
  "aiff",
  "arw",
  "avi",
  "bmp",
  "cr2",
  "cr3",
  "dng",
  "flac",
  "gif",
  "heic",
  "heif",
  "jpeg",
  "jpg",
  "m4a",
  "m4v",
  "mov",
  "mp3",
  "mp4",
  "nef",
  "orf",
  "png",
  "raf",
  "raw",
  "rw2",
  "svg",
  "tif",
  "tiff",
  "wav",
  "webm",
  "webp",
]);

export type PublicMedia = {
  id: string;
  ownerId: string;
  ownerEmail: string;
  albumId?: string;
  fileName: string;
  contentType: string;
  size: number;
  status: MediaDocument["status"];
  sharedWith: {
    userId: string;
    email: string;
    sharedAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

export type PublicAlbum = {
  id: string;
  ownerId: string;
  ownerEmail: string;
  name: string;
  sharedWith: {
    userId: string;
    email: string;
    sharedAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

export const sanitizeFileName = (fileName: string) => {
  const sanitized = fileName
    .trim()
    .replace(SAFE_FILE_NAME_PATTERN, "-")
    .replace(/^-+|-+$/g, "");

  return sanitized || "media";
};

export const isAllowedContentType = (contentType: string) => {
  return (
    contentType.startsWith("image/") ||
    contentType.startsWith("video/") ||
    contentType.startsWith("audio/")
  );
};

export const isAllowedMediaFile = (input: {
  contentType: string;
  fileName: string;
}) => {
  if (isAllowedContentType(input.contentType)) {
    return true;
  }

  const extension = input.fileName.split(".").pop()?.toLowerCase() ?? "";

  return MEDIA_FILE_EXTENSIONS.has(extension);
};

export const validateUploadRequest = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as Partial<{
    fileName: unknown;
    contentType: unknown;
    size: unknown;
  }>;
  const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
  const contentType =
    typeof body.contentType === "string" ? body.contentType.trim() : "";
  const size = typeof body.size === "number" ? body.size : Number.NaN;

  if (!fileName || !isAllowedMediaFile({ contentType, fileName })) {
    return null;
  }

  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_MEDIA_SIZE_BYTES) {
    return null;
  }

  return {
    fileName,
    contentType,
    size,
  };
};

export const normalizeAlbumName = (name: string) =>
  name.trim().replace(/\s+/g, " ");

export const validateAlbumName = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const name = normalizeAlbumName(value);

  return name && name.length <= 100 ? name : null;
};

export const validateUploadBatchRequest = (value: unknown) => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as Partial<{
    albumId: unknown;
    albumName: unknown;
    files: unknown;
  }>;

  if (!Array.isArray(body.files) || body.files.length === 0) {
    return null;
  }

  if (body.files.length > MAX_MEDIA_UPLOAD_BATCH_FILES) {
    return null;
  }

  const files = body.files.map(validateUploadRequest);

  if (files.some((file) => !file)) {
    return null;
  }

  const albumId =
    typeof body.albumId === "string" && ObjectId.isValid(body.albumId)
      ? new ObjectId(body.albumId)
      : null;
  const albumName = validateAlbumName(body.albumName);

  if (body.albumName !== undefined && !albumName) {
    return null;
  }

  return {
    albumId,
    albumName,
    files: files as NonNullable<ReturnType<typeof validateUploadRequest>>[],
  };
};

export type CompletedUploadPart = {
  etag: string;
  partNumber: number;
  size?: number;
};

export const getUploadPartCount = (size: number) =>
  Math.ceil(size / MEDIA_UPLOAD_PART_SIZE_BYTES);

export const validateUploadPartNumbers = (value: unknown, fileSize: number) => {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const maxPartNumber = getUploadPartCount(fileSize);
  const seenPartNumbers = new Set<number>();
  const partNumbers: number[] = [];

  for (const partNumber of value) {
    if (
      typeof partNumber !== "number" ||
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > maxPartNumber ||
      seenPartNumbers.has(partNumber)
    ) {
      return null;
    }

    seenPartNumbers.add(partNumber);
    partNumbers.push(partNumber);
  }

  return partNumbers;
};

export const validateCompletedUploadParts = (
  value: unknown,
  fileSize: number
): CompletedUploadPart[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }

  const maxPartNumber = getUploadPartCount(fileSize);
  const parts: CompletedUploadPart[] = [];
  const seenPartNumbers = new Set<number>();

  for (const part of value) {
    if (!part || typeof part !== "object") {
      return null;
    }

    const candidate = part as Partial<{
      etag: unknown;
      partNumber: unknown;
    }>;
    const etag = typeof candidate.etag === "string" ? candidate.etag.trim() : "";
    const partNumber =
      typeof candidate.partNumber === "number" ? candidate.partNumber : Number.NaN;

    if (
      !etag ||
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > maxPartNumber ||
      seenPartNumbers.has(partNumber)
    ) {
      return null;
    }

    seenPartNumbers.add(partNumber);
    parts.push({ etag, partNumber });
  }

  if (parts.length !== maxPartNumber) {
    return null;
  }

  return parts.sort((a, b) => a.partNumber - b.partNumber);
};

export const createObjectKey = (input: {
  user: PublicUser;
  mediaId: ObjectId;
  fileName: string;
}) => {
  return [
    "media",
    input.user.id,
    input.mediaId.toString(),
    sanitizeFileName(input.fileName),
  ].join("/");
};

export const toObjectId = (value: string) => {
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
};

export const toObjectIds = (value: unknown) => {
  if (!Array.isArray(value)) {
    return null;
  }

  const ids = value
    .filter((id): id is string => typeof id === "string" && ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  return ids.length === value.length && ids.length > 0 ? ids : null;
};

export const formatBytes = (bytes: number) => {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${Math.round((bytes / (1024 * 1024 * 1024)) * 10) / 10} GB`;
  }

  if (bytes >= 1024 * 1024) {
    return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
  }

  return `${bytes} bytes`;
};

export const toPublicMedia = (media: MediaDocument): PublicMedia => ({
  id: media._id.toString(),
  ownerId: media.ownerId.toString(),
  ownerEmail: media.ownerEmail,
  albumId: media.albumId?.toString(),
  fileName: media.fileName,
  contentType: media.contentType,
  size: media.size,
  status: media.status,
  sharedWith: media.sharedWith.map((share: MediaShareDocument) => ({
    userId: share.userId.toString(),
    email: share.email,
    sharedAt: share.sharedAt.toISOString(),
  })),
  createdAt: media.createdAt.toISOString(),
  updatedAt: media.updatedAt.toISOString(),
});

export const toPublicAlbum = (album: AlbumDocument): PublicAlbum => ({
  id: album._id.toString(),
  ownerId: album.ownerId.toString(),
  ownerEmail: album.ownerEmail,
  name: album.name,
  sharedWith: album.sharedWith.map((share: AlbumShareDocument) => ({
    userId: share.userId.toString(),
    email: share.email,
    sharedAt: share.sharedAt.toISOString(),
  })),
  createdAt: album.createdAt.toISOString(),
  updatedAt: album.updatedAt.toISOString(),
});
