import { useEffect, useRef, useState } from "react";
import { drawImageOnCanvas, getContainedImageSize } from "../utils/canvasUtil";

export const useCanvas = (imageUrl: string | undefined) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [imagePosition, setImagePosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [canvasBounds, setCanvasBounds] = useState({ width: 0, height: 0 });
  const [drawWidth, setDrawWidth] = useState(0);
  const [drawHeight, setDrawHeight] = useState(0);
  const canvasWidth = Math.round(drawWidth);
  const canvasHeight = Math.round(drawHeight);
  const canDrag =
    drawWidth > canvasBounds.width || drawHeight > canvasBounds.height;

  useEffect(() => {
    const updateCanvasSize = () => {
      const isWideLayout = window.innerWidth >= 1024;
      const availableWidth = isWideLayout
        ? window.innerWidth - 420
        : window.innerWidth - 64;
      const availableHeight = isWideLayout
        ? window.innerHeight - 180
        : window.innerHeight - 420;
      setCanvasBounds({
        width: Math.max(180, Math.min(900, availableWidth)),
        height: Math.max(180, Math.min(760, availableHeight)),
      });
    };

    updateCanvasSize();
    window.addEventListener("resize", updateCanvasSize);
    return () => window.removeEventListener("resize", updateCanvasSize);
  }, []);

  useEffect(() => {
    if (imageUrl) {
      const img = new Image();
      img.src = imageUrl;
      img.crossOrigin = "anonymous";
      img.onload = () => {
        setImage(img);
      };
    }
  }, [imageUrl]);

  useEffect(() => {
    if (canvasRef.current && image && canvasBounds.width && canvasBounds.height) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const { width, height } = getContainedImageSize(
          image.width,
          image.height,
          canvasBounds.width,
          canvasBounds.height
        );

        const nextWidth = Math.round(width);
        const nextHeight = Math.round(height);

        canvas.width = nextWidth;
        canvas.height = nextHeight;
        setDrawWidth(nextWidth);
        setDrawHeight(nextHeight);
        setImagePosition({ x: 0, y: 0 });

        drawImageOnCanvas(ctx, image, { x: 0, y: 0 }, nextWidth, nextHeight);
      }
    }
  }, [image, canvasBounds]);

  useEffect(() => {
    if (canvasRef.current && image && canvasWidth && canvasHeight) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        drawImageOnCanvas(ctx, image, imagePosition, canvasWidth, canvasHeight);
      }
    }
  }, [canvasHeight, canvasWidth, image, imagePosition]);

  const handleMouseDown = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canDrag) return;

    setIsDragging(true);
    setDragStart({
      x: event.clientX - imagePosition.x,
      y: event.clientY - imagePosition.y,
    });
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      const newX = event.clientX - dragStart.x;
      const newY = event.clientY - dragStart.y;

      // Ensure the image does not move out of the canvas boundaries
      const clampedX =
        drawWidth > canvasBounds.width
          ? Math.min(0, Math.max(newX, canvasBounds.width - drawWidth))
          : 0;
      const clampedY =
        drawHeight > canvasBounds.height
          ? Math.min(0, Math.max(newY, canvasBounds.height - drawHeight))
          : 0;

      setImagePosition({
        x: clampedX,
        y: clampedY,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  return {
    canvasRef,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    canvasWidth,
    canvasHeight,
    isDragging,
    canDrag,
  };
};
