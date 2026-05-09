"use client";
import React, { useCallback, useEffect, useState } from "react";
import CustomSlider from "../custom/CustomSlider";
import { useAppContext } from "@/contexts/AppContextProvider";
import { DEFAULT_PHOTO_CONFIG, IPhotoConfig } from "./PhotoConfig";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";

const sliderControls: {
  title: string;
  section: "Light" | "Detail" | "Color";
  configKey: keyof IPhotoConfig;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  formatValue?: (value: number) => string;
}[] = [
  {
    title: "Brightness",
    section: "Light",
    configKey: "brightness",
    min: 0,
    max: 2,
    step: 0.01,
    defaultValue: DEFAULT_PHOTO_CONFIG.brightness as number,
    formatValue: (value) => `${Math.round(value * 100)}%`,
  },
  {
    title: "Contrast",
    section: "Light",
    configKey: "contrast",
    min: 0,
    max: 2,
    step: 0.01,
    defaultValue: DEFAULT_PHOTO_CONFIG.contrast as number,
    formatValue: (value) => `${Math.round(value * 100)}%`,
  },
  {
    title: "Blur",
    section: "Detail",
    configKey: "blur",
    min: 0,
    max: 10,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.blur as number,
    formatValue: (value) => `${value}px`,
  },
  {
    title: "Red",
    section: "Color",
    configKey: "red",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.red as number,
  },
  {
    title: "Green",
    section: "Color",
    configKey: "green",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.green as number,
  },
  {
    title: "Blue",
    section: "Color",
    configKey: "blue",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.blue as number,
  },
];

const ToolBox = () => {
  const { state, dispatch } = useAppContext();
  const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(
    state.currentPhoto?.config ?? DEFAULT_PHOTO_CONFIG
  );

  const updatePhotoConfig = useCallback(
    (config: IPhotoConfig) => {
      dispatch({
        type: AppActionTypes.UPDATE_PHOTO_CONFIG,
        payload: config,
      });
    },
    [dispatch]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => updatePhotoConfig(photoConfig), 120);
    return () => {
      window.clearTimeout(timer);
    };
  }, [updatePhotoConfig, photoConfig]);

  useEffect(() => {
    if (state.currentPhoto?.config) {
      setPhotoConfig(state.currentPhoto.config);
    }
  }, [state.currentPhoto?.config]);

  const resetControl = (configKey: keyof IPhotoConfig) => {
    setPhotoConfig((currentConfig) => ({
      ...currentConfig,
      [configKey]: DEFAULT_PHOTO_CONFIG[configKey],
    }));
  };

  const groupedControls = sliderControls.reduce<
    Record<string, typeof sliderControls>
  >((groups, control) => {
    return {
      ...groups,
      [control.section]: [...(groups[control.section] ?? []), control],
    };
  }, {});

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200 px-4 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          Adjustments
        </p>
        <h2 className="mt-1 text-base font-semibold text-slate-950">
          Image Controls
        </h2>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {Object.entries(groupedControls).map(([section, controls]) => (
          <section key={section} className="mb-6 last:mb-0">
            <h3 className="mb-3 text-xs font-semibold text-slate-500">
              {section}
            </h3>
            <div className="space-y-4">
              {controls.map((control) => (
                <CustomSlider
                  key={control.configKey}
                  {...control}
                  config={photoConfig}
                  onConfigUpdate={setPhotoConfig}
                  onReset={() => resetControl(control.configKey)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default ToolBox;
