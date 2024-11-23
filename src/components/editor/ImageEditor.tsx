"use client";
import React, { useEffect, useState, useCallback, useMemo } from "react";
import Stage from "./Stage";
import ToolBox from "./ToolBox";
import CustomJimp from "@/constants/CustomJimp";
import Jimp from "jimp";
import CustomSpinner from "../custom/CustomSpinner";
import { useAppContext } from "@/contexts/AppContextProvider";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";
import { processPhotoConfig } from "./PhotoConfig";

const ImageEditor = () => {
  const { state, dispatch } = useAppContext();
  const baseUrl = "https://picsum.photos/1080/1920";
  const [imageUrl, setImageUrl] = useState<string>();

  // Fetch and update photo
  useEffect(() => {
    const fetchPhoto = async () => {
      const image = await CustomJimp.read(baseUrl);
      dispatch({
        type: AppActionTypes.UPDATE_PHOTO,
        payload: image,
      });
    };
    fetchPhoto();
  }, [dispatch]);

  // Process photo and set image URL
  const processPhoto = useCallback(async () => {
    if (state?.currentPhoto?.data) {
      const time = Date.now();
      let data = state?.currentPhoto?.data;
      data = state?.currentPhoto?.config
        ? processPhotoConfig(data, state?.currentPhoto?.config)
        : data;
      console.log(
        "processed in",
        (Date.now() - time) / 1000,
        " secs",
        state?.currentPhoto?.config
      );
      setImageUrl(await data?.getBase64Async(CustomJimp.MIME_JPEG));
    }
  }, [state?.currentPhoto?.data, state?.currentPhoto?.config]);

  useEffect(() => {
    processPhoto();
  }, [processPhoto]);

  // Memoized renderer
  const renderer = useMemo(() => {
    if (imageUrl) {
      return <Stage imageUrl={imageUrl} />;
    } else {
      return <CustomSpinner />;
    }
  }, [imageUrl]);

  return (
    <div className="h-screen">
      <div className="flex h-full">
        <div className="basis-3/12">
          <ToolBox />
        </div>
        <div className="basis-9/12 h-full flex items-center justify-center bg-black">
          {renderer}
        </div>
      </div>
    </div>
  );
};

export default ImageEditor;
