export const convertHeicBlobToPng = async (blob: File): Promise<Blob> => {
  const { heicTo, isHeic } = await import("heic-to");
  const isHeicImage = await isHeic(blob);

  if (!isHeicImage) {
    throw new Error("The selected file does not look like a valid HEIC image.");
  }

  return heicTo({
    blob,
    type: "image/png",
  });
};
