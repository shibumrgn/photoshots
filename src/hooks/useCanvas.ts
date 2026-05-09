import { useEffect, useRef, useState } from "react";
import { getContainedImageSize } from "../utils/canvasUtil";

type Point = {
  x: number;
  y: number;
};

const getClampedPan = (
  pan: Point,
  viewportWidth: number,
  viewportHeight: number,
  zoomedWidth: number,
  zoomedHeight: number
) => ({
  x:
    zoomedWidth > viewportWidth
      ? Math.min(0, Math.max(pan.x, viewportWidth - zoomedWidth))
      : (viewportWidth - zoomedWidth) / 2,
  y:
    zoomedHeight > viewportHeight
      ? Math.min(0, Math.max(pan.y, viewportHeight - zoomedHeight))
      : (viewportHeight - zoomedHeight) / 2,
});

export const useCanvas = (imageUrl: string | undefined, zoom = 1) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [imagePan, setImagePan] = useState<Point>({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<Point>({ x: 0, y: 0 });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [canvasBounds, setCanvasBounds] = useState({ width: 0, height: 0 });
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const baseScaleRef = useRef(1);
  const imageSizeRef = useRef({ width: 0, height: 0 });
  const canvasWidth = Math.round(viewportSize.width);
  const canvasHeight = Math.round(viewportSize.height);
  const zoomedWidth = image ? image.width * baseScaleRef.current * zoom : 0;
  const zoomedHeight = image ? image.height * baseScaleRef.current * zoom : 0;
  const canDrag =
    zoomedWidth > viewportSize.width || zoomedHeight > viewportSize.height;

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
    if (!imageUrl) {
      setImage(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const shouldResetPan =
        imageSizeRef.current.width !== img.width ||
        imageSizeRef.current.height !== img.height;

      imageSizeRef.current = {
        width: img.width,
        height: img.height,
      };
      setImage(img);
      if (shouldResetPan) {
        setImagePan({ x: 0, y: 0 });
      }
    };
    img.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => {
    if (!image || !canvasBounds.width || !canvasBounds.height) {
      return;
    }

    const containedSize = getContainedImageSize(
      image.width,
      image.height,
      canvasBounds.width,
      canvasBounds.height
    );
    const nextWidth = Math.round(containedSize.width);
    const nextHeight = Math.round(containedSize.height);

    baseScaleRef.current = nextWidth / image.width;
    setViewportSize({
      width: nextWidth,
      height: nextHeight,
    });
    setImagePan((currentPan) =>
      getClampedPan(
        currentPan,
        nextWidth,
        nextHeight,
        image.width * baseScaleRef.current * zoom,
        image.height * baseScaleRef.current * zoom
      )
    );
  }, [canvasBounds, image, zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image || !canvasWidth || !canvasHeight) {
      return;
    }

    const devicePixelRatio = window.devicePixelRatio || 1;
    const backingWidth = Math.max(1, Math.round(canvasWidth * devicePixelRatio));
    const backingHeight = Math.max(
      1,
      Math.round(canvasHeight * devicePixelRatio)
    );

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const scale = baseScaleRef.current * zoom;
    const visibleSourceX = Math.max(0, -imagePan.x / scale);
    const visibleSourceY = Math.max(0, -imagePan.y / scale);
    const visibleSourceWidth = Math.min(image.width, canvasWidth / scale);
    const visibleSourceHeight = Math.min(image.height, canvasHeight / scale);
    const destinationX = imagePan.x > 0 ? imagePan.x : 0;
    const destinationY = imagePan.y > 0 ? imagePan.y : 0;
    const destinationWidth = visibleSourceWidth * scale;
    const destinationHeight = visibleSourceHeight * scale;

    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      visibleSourceX,
      visibleSourceY,
      visibleSourceWidth,
      visibleSourceHeight,
      destinationX,
      destinationY,
      destinationWidth,
      destinationHeight
    );
  }, [canvasHeight, canvasWidth, image, imagePan, zoom]);

  const handleMouseDown = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canDrag) return;

    setIsDragging(true);
    setDragStart({
      x: event.clientX - imagePan.x,
      y: event.clientY - imagePan.y,
    });
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) {
      return;
    }

    const nextPan = getClampedPan(
      {
        x: event.clientX - dragStart.x,
        y: event.clientY - dragStart.y,
      },
      canvasWidth,
      canvasHeight,
      zoomedWidth,
      zoomedHeight
    );

    setImagePan(nextPan);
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
