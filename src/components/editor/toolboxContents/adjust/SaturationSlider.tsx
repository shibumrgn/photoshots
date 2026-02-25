import CustomSlider from "@/components/custom/CustomSlider";
import { useAppContext } from "@/contexts/AppContextProvider";
import React, { useEffect, useState } from "react";
import { IPhotoConfig } from "../../PhotoConfig";

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const SaturationSlider = (props: IProps) => {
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
        max={2}
        step={0.01}
        title="Saturation"
        config={photoConfig}
        configKey="saturation"
        onConfigUpdate={(config) => {
          setPhotoConfig(config);
          props.onConfigUpdate(config);
        }}
      />
    </div>
  );
};

export default SaturationSlider;
