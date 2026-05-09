export const IMAGE_FILE_ACCEPT =
  "image/*,.heic,.heif,.arw,image/heic,image/heif,image/heic-sequence,image/heif-sequence,image/x-sony-arw,application/octet-stream";

export const UNSUPPORTED_RAW_EXTENSIONS = [
  ".cr2",
  ".cr3",
  ".nef",
  ".dng",
  ".raf",
  ".orf",
  ".rw2",
  ".pef",
];

export type ImageLikeFile = {
  name: string;
  type?: string;
};

export const isLikelyHeicFile = (file: ImageLikeFile) => {
  const fileName = file.name.toLowerCase();
  const fileType = (file.type ?? "").toLowerCase();

  return (
    fileName.endsWith(".heic") ||
    fileName.endsWith(".heif") ||
    fileType === "image/heic" ||
    fileType === "image/heif" ||
    fileType === "image/heic-sequence" ||
    fileType === "image/heif-sequence"
  );
};

export const isLikelyArwFile = (file: ImageLikeFile) => {
  const fileName = file.name.toLowerCase();
  const fileType = (file.type ?? "").toLowerCase();

  return fileName.endsWith(".arw") || fileType === "image/x-sony-arw";
};

export const isUnsupportedRawFile = (file: ImageLikeFile) => {
  const fileName = file.name.toLowerCase();
  return UNSUPPORTED_RAW_EXTENSIONS.some((extension) =>
    fileName.endsWith(extension)
  );
};

export { getRawDecodeKey } from "../rawControls.js";
