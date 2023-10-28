import CustomSlider from '@/components/custom/CustomSlider'
import { useAppContext } from '@/contexts/AppContextProvider'
import React, { useCallback, useEffect, useState } from 'react'
import { IPhotoConfig } from '../../PhotoConfig'
import { v4 } from 'uuid'

interface IProps {
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const GreenSlider = (props: IProps) => {

    const {state} = useAppContext();
    const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(state?.currentPhotoConfig);


    useEffect(() => {
      if(photoConfig?.uid !== state?.currentPhotoConfig?.uid) {
        setPhotoConfig(state?.currentPhotoConfig);
      }
    }, [state?.currentPhotoConfig, photoConfig]);
    

    const onChangeHandler = useCallback((green: number) => {
      (() => setPhotoConfig(photoConfig => {
        console.log("green prev", photoConfig);
        const update = {
          ...photoConfig,
          uid: v4(),
          green
        };
        console.log("green next", update);
        props.onConfigUpdate(update);
        return update;
      }))();
    }, [props]);

  return (
    <div>
        <CustomSlider
            min={0}
            max={100}
            step={1}
            title='Green'
            value={0}
            onChange={onChangeHandler}
        />
    </div>
  )
}

export default GreenSlider