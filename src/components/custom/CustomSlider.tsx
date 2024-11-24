import Slider from "rc-slider";
import React, { useCallback, useEffect, useState } from "react";
import "rc-slider/assets/index.css";
import { IPhotoConfig } from "../editor/PhotoConfig";
import { v4 } from "uuid";

interface IProps {
  title?: string;
  max: number;
  min: number;
  step: number;
  config: IPhotoConfig;
  configKey: keyof IPhotoConfig;
  onConfigUpdate: (config: IPhotoConfig) => void;
}

const CustomSlider = (props: IProps) => {
  const [value, setValue] = useState<number>(
    props.config && typeof props.config[props.configKey] === "number"
      ? (props.config[props.configKey] as number)
      : 0
  );

  const onValueChange = useCallback(
    (value: number) => {
      console.log("Slider value changed:", value);
      setValue(value);
      const update = {
        ...props.config,
        uid: v4(),
        [props.configKey]: value,
      };
      console.log("Calling onConfigUpdate with:", update); // Add this line
      props.onConfigUpdate(update);
    },
    [props]
  );

  useEffect(() => {
    console.log(
      "Slider value updated from props:",
      props.config ? props.config[props.configKey] : 0
    );
    setValue(
      props.config && typeof props.config[props.configKey] === "number"
        ? (props.config[props.configKey] as number)
        : 0
    );
  }, [props.config, props.configKey]);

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
