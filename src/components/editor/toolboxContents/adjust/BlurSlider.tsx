import CustomSlider from '@/components/custom/CustomSlider'
import { useAppContext } from '@/contexts/AppContextProvider'
import React, { useCallback, useEffect, useState } from 'react'
import { IPhotoConfig } from '../../PhotoConfig'
import { v4 } from 'uuid'

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const BlurSlider = (props: IProps) => {

    const {state} = useAppContext();
    const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(state?.currentPhotoConfig);

    useEffect(() => {
      if(photoConfig?.uid !== state?.currentPhotoConfig?.uid) {
        setPhotoConfig(state?.currentPhotoConfig);
      }
    }, [state?.currentPhotoConfig, photoConfig]);
    

    const onChangeHandler = useCallback((blur: number) => {
      (() => setPhotoConfig(photoConfig => {
        const update = {
          ...photoConfig,
          uid: v4(),
          blur
        };
        props.onConfigUpdate(update);
        return update;
      }))();
    }, [props]);
    
  return (
    <div>
        <CustomSlider
            min={1}
            max={10}
            step={1}
            title='Blur'
            value={0}
            onChange={onChangeHandler}
        />
    </div>
  )
}

export default BlurSlider