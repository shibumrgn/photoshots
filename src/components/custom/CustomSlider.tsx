import Slider from 'rc-slider';
import React, { useCallback, useEffect, useState } from 'react';
import 'rc-slider/assets/index.css';

interface IProps {
    title?: string;
    max: number;
    min: number;
    step: number;
    value?: number;
    onChange?: (value: number) => void;
}

const CustomSlider = (props: IProps) => {
  
  const [value, setValue] = useState<number>(0);

  const onValueChange = useCallback((value: number) => {
    if(props.onChange) {
      props.onChange(value)
    }
  }, [props]);

  useEffect(() => {
    if(value) {
      onValueChange ? onValueChange(value): null;
    }
  }, [value, onValueChange]);
  

  return (
    <div className='h-full w-full p-5'>
        <span className='text-base'>{props.title} ({value})</span>
        <Slider
            max={props.max}
            min={props.min}
            step={props.step}
            defaultValue={props.value}
            className='my-5'
            onChange={(value) => !Array.isArray(value) ? setValue(value): null}
        />
    </div>
  )
}

export default CustomSlider