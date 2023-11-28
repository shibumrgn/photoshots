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
    const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(state?.currentPhoto?.config as IPhotoConfig);

    useEffect(() => {
      if(photoConfig?.uid !== state?.currentPhoto?.config?.uid) {
        setPhotoConfig(state?.currentPhoto?.config as IPhotoConfig);
      }
    }, [state?.currentPhoto?.config, photoConfig]);
    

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