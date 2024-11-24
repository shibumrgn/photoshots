import CustomSlider from "@/components/custom/CustomSlider";
import { useAppContext } from "@/contexts/AppContextProvider";
import React, { useEffect, useState } from "react";
import { IPhotoConfig } from "../../PhotoConfig";

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const BrightnessSlider = (props: IProps) => {
  const { state } = useAppContext();
  const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(
    state?.currentPhoto?.config as IPhotoConfig
  );

  useEffect(() => {
    setPhotoConfig(state?.currentPhoto?.config as IPhotoConfig);
  }, [state?.currentPhoto?.config]);

  return (
    <div>
      <CustomSlider
        min={-1}
        max={1}
        step={0.01}
        title="Brightness"
        config={photoConfig}
        configKey="brightness"
        onConfigUpdate={(config) => {
          setPhotoConfig(config);
          props.onConfigUpdate(config);
        }}
      />
    </div>
  );
};

export default BrightnessSlider;
