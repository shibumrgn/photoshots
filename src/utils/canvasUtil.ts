export const drawImageOnCanvas = (
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  imagePosition: { x: number; y: number },
  canvasWidth: number,
  canvasHeight: number
) => {
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  ctx.drawImage(image, imagePosition.x, imagePosition.y, canvasWidth, canvasHeight);
};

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
