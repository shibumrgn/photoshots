"use client";
import React, { useEffect, useRef } from "react";
import { useCanvas } from "../../hooks/useCanvas";
import { ClipLoader } from "react-spinners";

interface IProps {
  imageUrl: string | undefined;
  zoom?: number;
  onZoomChange?: (direction: 1 | -1) => void;
  isProcessing?: boolean;
}

const Stage = ({
  imageUrl,
  zoom = 1,
  onZoomChange,
  isProcessing = false,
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
  } = useCanvas(imageUrl);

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
      className="relative rounded-xl border border-slate-300 bg-white p-3 shadow-xl shadow-slate-300/40"
      aria-busy={isProcessing}
    >
      <div className="stage-mat rounded-lg border border-slate-200 p-3">
        <canvas
          ref={canvasRef}
          onMouseDown={isProcessing ? undefined : handleMouseDown}
          onMouseMove={isProcessing ? undefined : handleMouseMove}
          onMouseUp={isProcessing ? undefined : handleMouseUp}
          onMouseLeave={isProcessing ? undefined : handleMouseUp}
          className="block rounded-sm bg-white shadow-md"
          style={{
            width: `${Math.round(canvasWidth * zoom)}px`,
            height: `${Math.round(canvasHeight * zoom)}px`,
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
        <div className="absolute inset-0 z-10 grid place-items-center rounded-xl bg-white/65 backdrop-blur-[1px]">
          <div className="grid h-20 w-20 place-items-center rounded-lg border border-slate-200 bg-white/90 shadow-sm">
            <ClipLoader color="#2563eb" loading size={32} />
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default Stage;
