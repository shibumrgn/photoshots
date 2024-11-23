import Slider from "rc-slider";
import React, { useCallback, useEffect, useState } from "react";
import "rc-slider/assets/index.css";

interface IProps {
  title?: string;
  max: number;
  min: number;
  step: number;
  value?: number;
  onChange?: (value: number) => void;
}

const CustomSlider = (props: IProps) => {
  const [value, setValue] = useState<number>(props.value || 0);

  const onValueChange = useCallback(
    (value: number) => {
      setValue(value);
      if (props.onChange) {
        props.onChange(value);
      }
    },
    [props]
  );

  return (
    <div className="flex flex-col items-center w-full p-4">
      {props.title && (
        <span className="text-sm font-medium text-gray-400 mb-2 self-start">
          {props.title} ({value})
        </span>
      )}
      <input
        type="range"
        max={props.max}
        min={props.min}
        step={props.step}
        value={value}
        className="w-full"
        onChange={(e) => onValueChange(Number(e.target.value))}
      />
    </div>
  );
};

export default CustomSlider;
