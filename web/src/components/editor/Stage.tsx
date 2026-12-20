"use client";
import React, { useEffect, useRef } from "react";
import { useCanvas } from "../../hooks/useCanvas";
import { ClipLoader } from "react-spinners";

interface IProps {
  imageUrl: string | undefined;
  zoom?: number;
  onZoomChange?: (direction: 1 | -1) => void;
  isProcessing?: boolean;
  canvasTone?: "dark" | "mid" | "light";
}

const Stage = ({
  imageUrl,
  zoom = 1,
  onZoomChange,
  isProcessing = false,
  canvasTone = "dark",
}: IProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const {
    canvasRef,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    canvasWidth,
    canvasHeight,
    isDragging,
    canDrag,
  } = useCanvas(imageUrl, zoom);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !onZoomChange) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();
      if (isProcessing) {
        return;
      }

      onZoomChange(event.deltaY < 0 ? 1 : -1);
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      stage.removeEventListener("wheel", handleWheel);
    };
  }, [isProcessing, onZoomChange]);

  return (
    <div
      ref={stageRef}
      className={`relative p-5 ${canvasTone === "dark" ? "bg-[#202020]" : canvasTone === "mid" ? "bg-[#808080]" : "bg-[#F0F0F0]"}`}
      aria-busy={isProcessing}
    >
      <div>
        <canvas
          ref={canvasRef}
          onMouseDown={isProcessing ? undefined : handleMouseDown}
          onMouseMove={isProcessing ? undefined : handleMouseMove}
          onMouseUp={isProcessing ? undefined : handleMouseUp}
          onMouseLeave={isProcessing ? undefined : handleMouseUp}
          className="block bg-white shadow-md"
          style={{
            width: `${canvasWidth}px`,
            height: `${canvasHeight}px`,
            cursor: isProcessing
              ? "wait"
              : canDrag
              ? isDragging
                ? "grabbing"
                : "grab"
              : "default",
          }}
        />
      </div>
      {isProcessing ? (
        <div className="absolute inset-0 z-10 grid place-items-center bg-[#202020]/75">
          <div className="grid h-20 w-20 place-items-center rounded-lg bg-white">
            <ClipLoader color="#212529" loading size={32} />
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default Stage;
