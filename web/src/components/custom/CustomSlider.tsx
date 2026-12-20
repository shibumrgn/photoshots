import React, { useCallback, useEffect, useState } from "react";
import { type PhotoProcessingConfig as IPhotoConfig } from "@/core";

interface IProps {
  title?: string;
  defaultValue?: number;
  formatValue?: (value: number) => string;
  max: number;
  min: number;
  step: number;
  config: IPhotoConfig | undefined;
  configKey: keyof IPhotoConfig;
  onConfigUpdate: (config: IPhotoConfig) => void;
  onReset?: () => void;
}

const getConfigValue = (
  config: IPhotoConfig | undefined,
  configKey: keyof IPhotoConfig,
  defaultValue: number
) =>
  config && typeof config[configKey] === "number"
    ? (config[configKey] as number)
    : defaultValue;

const CustomSlider = ({
  title,
  defaultValue = 0,
  max,
  min,
  step,
  formatValue,
  config,
  configKey,
  onConfigUpdate,
  onReset,
}: IProps) => {
  const [value, setValue] = useState<number>(
    getConfigValue(config, configKey, defaultValue)
  );
  const displayValue = formatValue ? formatValue(value) : String(value);
  const percentage = ((value - min) / (max - min)) * 100;

  const onValueChange = useCallback(
    (value: number) => {
      setValue(value);
      onConfigUpdate({
        ...config,
        [configKey]: value,
      });
    },
    [config, configKey, onConfigUpdate]
  );

  useEffect(() => {
    setValue(getConfigValue(config, configKey, defaultValue));
  }, [config, configKey, defaultValue]);

  return (
    <div className="rounded-lg border border-steel-300 bg-white px-3 py-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-3">
        {title && (
          <label
            htmlFor={`slider-${configKey}`}
            className="text-sm font-medium text-steel-700"
          >
            {title}
          </label>
        )}
        <div className="flex items-center gap-2">
          <span className="min-w-[54px] rounded-md border border-steel-300 bg-steel-100 px-2 py-1 text-right text-xs tabular-nums text-steel-700">
            {displayValue}
          </span>
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="h-6 rounded-md px-2 text-xs font-medium text-steel-700 transition hover:bg-steel-200 hover:text-steel-900"
              aria-label={`Reset ${title ?? configKey}`}
            >
              Reset
            </button>
          )}
        </div>
      </div>
      <input
        id={`slider-${configKey}`}
        type="range"
        max={max}
        min={min}
        step={step}
        value={value}
        className="editor-range w-full"
        style={{
          background: `linear-gradient(to right, #212529 ${percentage}%, #DEE2E6 ${percentage}%)`,
        }}
        onChange={(e) => onValueChange(Number(e.target.value))}
      />
    </div>
  );
};

export default CustomSlider;
