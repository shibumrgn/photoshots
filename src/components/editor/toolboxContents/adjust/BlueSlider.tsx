import CustomSlider from "@/components/custom/CustomSlider";
import { useAppContext } from "@/contexts/AppContextProvider";
import React, { useEffect, useState } from "react";
import { IPhotoConfig } from "../../PhotoConfig";

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const BlueSlider = (props: IProps) => {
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
        min={0}
        max={100}
        step={1}
        title="Blue"
        config={photoConfig}
        configKey="blue"
        onConfigUpdate={(config) => {
          setPhotoConfig(config);
          props.onConfigUpdate(config);
        }}
      />
    </div>
  );
};

export default BlueSlider;
