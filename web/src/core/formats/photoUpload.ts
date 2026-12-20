const PHOTO_EXTENSIONS = new Set([
  "arw", "cr2", "cr3", "dng", "jpeg", "jpg", "nef", "orf",
  "png", "raf", "raw", "rw2", "tif", "tiff",
]);

export const PHOTO_FILE_ACCEPT =
  "image/jpeg,image/png,image/tiff,.arw,.cr2,.cr3,.dng,.nef,.orf,.raf,.raw,.rw2,.tif,.tiff";

export const isAllowedPhotoFile = (file: { fileName: string; contentType: string }) => {
  const extension = file.fileName.split(".").pop()?.toLowerCase() ?? "";
  const contentType = file.contentType.toLowerCase();

  return (
    PHOTO_EXTENSIONS.has(extension) &&
    (contentType === "" ||
      contentType === "application/octet-stream" ||
      (contentType.startsWith("image/") &&
        contentType !== "image/svg+xml" &&
        contentType !== "image/gif"))
  );
};
