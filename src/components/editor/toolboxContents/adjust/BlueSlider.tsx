import CustomButton from '@/components/buttons/CustomButton'
import CustomSlider from '@/components/custom/CustomSlider'
import { AppActionTypes } from '@/constants/actions/AppActionsTypes'
import { useAppContext } from '@/contexts/AppContextProvider'
import React, { useCallback, useEffect, useState } from 'react'
import { IPhotoConfig } from '../../PhotoConfig'
import { v4 } from 'uuid'

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const BlueSlider = (props: IProps) => {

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
            min={0}
            max={100}
            step={1}
            title='Blue'
            value={0}
            onChange={blue => {
              const update = {
                  ...photoConfig,
                  uid: v4(),
                  blue
                }
              setPhotoConfig(update);
              props.onConfigUpdate(update);
            }}
        />
    </div>
  )
}

export default BlueSlider