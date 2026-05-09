export const getContainedImageSize = (
  imageWidth: number,
  imageHeight: number,
  maxWidth: number,
  maxHeight: number
) => {
  const aspectRatio = imageWidth / imageHeight;
  const maxAspectRatio = maxWidth / maxHeight;

  if (aspectRatio > maxAspectRatio) {
    return {
      width: maxWidth,
      height: maxWidth / aspectRatio,
    };
  }

  return {
    width: maxHeight * aspectRatio,
    height: maxHeight,
  };
};
