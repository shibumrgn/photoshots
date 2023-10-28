import CustomSlider from '@/components/custom/CustomSlider'
import { useAppContext } from '@/contexts/AppContextProvider'
import React, { useEffect, useState } from 'react'
import { IPhotoConfig } from '../../PhotoConfig'
import { v4 } from 'uuid'

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const ContrastSlider = (props: IProps) => {

    const {state} = useAppContext();
    const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(state?.currentPhotoConfig);

    useEffect(() => {
      if(photoConfig?.uid !== state?.currentPhotoConfig?.uid) {
        setPhotoConfig(state?.currentPhotoConfig);
      }
    }, [state?.currentPhotoConfig, photoConfig]);

  return (
    <div>
        <CustomSlider
            min={-1}
            max={1}
            step={0.01}
            title='Contrast'
            value={0}
            onChange={contrast => {
              const update = {
                  ...photoConfig,
                  uid: v4(),
                  contrast
                }
              setPhotoConfig(update);
              props.onConfigUpdate(update);
            }}
        />
    </div>
  )
}

export default ContrastSlider