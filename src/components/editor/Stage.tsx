"use client";
import React, { useEffect, useRef } from "react";

interface IProps {
  imageUrl: string | undefined;
}

const Stage = ({ imageUrl }: IProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (imageUrl && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.src = imageUrl;
      img.onload = () => {
        if (ctx) {
          canvas.width = img.width;
          canvas.height = img.height;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, img.width, img.height);
        }
      };
    }
  }, [imageUrl]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        maxWidth: "100%",
        maxHeight: "100%",
        padding: "20px",
        boxSizing: "border-box",
      }}
    />
  );
};

export default Stage;
