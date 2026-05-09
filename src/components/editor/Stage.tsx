"use client";
import React from "react";
import { useCanvas } from "../../hooks/useCanvas";

interface IProps {
  imageUrl: string | undefined;
  zoom?: number;
}

const Stage = ({ imageUrl, zoom = 1 }: IProps) => {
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

  return (
    <div className="rounded-xl border border-slate-300 bg-white p-3 shadow-xl shadow-slate-300/40">
      <div className="stage-mat rounded-lg border border-slate-200 p-3">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="block rounded-sm bg-white shadow-md"
          style={{
            width: `${Math.round(canvasWidth * zoom)}px`,
            height: `${Math.round(canvasHeight * zoom)}px`,
            cursor: canDrag ? (isDragging ? "grabbing" : "grab") : "default",
          }}
        />
      </div>
    </div>
  );
};

export default Stage;
