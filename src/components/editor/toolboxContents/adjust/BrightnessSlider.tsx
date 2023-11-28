import CustomSlider from '@/components/custom/CustomSlider'
import { useAppContext } from '@/contexts/AppContextProvider'
import React, { useEffect, useState } from 'react'
import { IPhotoConfig } from '../../PhotoConfig'
import { v4 } from 'uuid'

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const BrightnessSlider = (props: IProps) => {

    const {state} = useAppContext();
    const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(state?.currentPhoto?.config as IPhotoConfig);

    useEffect(() => {
      if(photoConfig?.uid !== state?.currentPhoto?.config?.uid) {
        setPhotoConfig(state?.currentPhoto?.config as IPhotoConfig);
      }
    }, [state?.currentPhoto?.config, photoConfig]);

  return (
    <div>
        <CustomSlider
            min={-1}
            max={1}
            step={0.01}
            title='Brightness'
            value={0}
            onChange={brightness => {
              const update = {
                  ...photoConfig,
                  uid: v4(),
                  brightness
                }
              setPhotoConfig(update);
              props.onConfigUpdate(update);
            }}
        />
    </div>
  )
}

export default BrightnessSlider