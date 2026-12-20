"use client";
import React, { useCallback, useEffect, useState } from "react";
import CustomSlider from "../custom/CustomSlider";
import { useAppContext } from "@/contexts/AppContextProvider";
import {
  DEFAULT_PHOTO_CONFIG,
  type PhotoProcessingConfig as IPhotoConfig,
} from "@/core";
import { AppActionTypes } from "@/constants/actions/AppActionsTypes";

type SliderControl = {
  title: string;
  section: "Light" | "Detail" | "Color" | "Skin Tone";
  configKey: keyof IPhotoConfig;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  formatValue?: (value: number) => string;
};

const rawControls: Omit<SliderControl, "section">[] = [
  {
    title: "RAW Exposure",
    configKey: "rawExposure",
    min: -2,
    max: 2,
    step: 0.1,
    defaultValue: DEFAULT_PHOTO_CONFIG.rawExposure as number,
    formatValue: (value) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`,
  },
  {
    title: "Temperature",
    configKey: "rawTemperature",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.rawTemperature as number,
  },
  {
    title: "Tint",
    configKey: "rawTint",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.rawTint as number,
  },
];

const sliderControls: SliderControl[] = [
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
    title: "Haze",
    section: "Detail",
    configKey: "haze",
    min: 0,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.haze as number,
    formatValue: (value) => `${value}%`,
  },
  {
    title: "Saturation",
    section: "Color",
    configKey: "saturation",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.saturation as number,
    formatValue: (value) => `${value}%`,
  },
  {
    title: "Color Intensity",
    section: "Color",
    configKey: "colorIntensity",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.colorIntensity as number,
    formatValue: (value) => `${value}%`,
  },
  {
    title: "Yellow Balance",
    section: "Color",
    configKey: "yellowBalance",
    min: -100,
    max: 100,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.yellowBalance as number,
    formatValue: (value) => {
      if (value < 0) return `Yellow +${Math.abs(value)}%`;
      if (value > 0) return `Reduce ${value}%`;
      return "Neutral";
    },
  },
  {
    title: "Warmth",
    section: "Skin Tone",
    configKey: "skinWarmth",
    min: -30,
    max: 30,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.skinWarmth as number,
  },
  {
    title: "Skin Brightness",
    section: "Skin Tone",
    configKey: "skinBrightness",
    min: -30,
    max: 30,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.skinBrightness as number,
  },
  {
    title: "Smoothness",
    section: "Skin Tone",
    configKey: "skinSmoothness",
    min: 0,
    max: 40,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.skinSmoothness as number,
    formatValue: (value) => `${value}%`,
  },
  {
    title: "Skin Glow",
    section: "Skin Tone",
    configKey: "skinGlow",
    min: 0,
    max: 40,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.skinGlow as number,
    formatValue: (value) => `${value}%`,
  },
  {
    title: "Skin Gloss",
    section: "Skin Tone",
    configKey: "skinGloss",
    min: 0,
    max: 40,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.skinGloss as number,
    formatValue: (value) => `${value}%`,
  },
  {
    title: "Soft Radius",
    section: "Skin Tone",
    configKey: "skinSoftRadius",
    min: 0,
    max: 30,
    step: 1,
    defaultValue: DEFAULT_PHOTO_CONFIG.skinSoftRadius as number,
    formatValue: (value) => `${value}px`,
  },
];

const hazeColorControls: {
  title: string;
  configKey: keyof IPhotoConfig;
  defaultValue: number;
}[] = [
  {
    title: "Red Proportion",
    configKey: "hazeRed",
    defaultValue: DEFAULT_PHOTO_CONFIG.hazeRed as number,
  },
  {
    title: "Green Proportion",
    configKey: "hazeGreen",
    defaultValue: DEFAULT_PHOTO_CONFIG.hazeGreen as number,
  },
  {
    title: "Blue Proportion",
    configKey: "hazeBlue",
    defaultValue: DEFAULT_PHOTO_CONFIG.hazeBlue as number,
  },
];

const ToolBox = () => {
  const { state, dispatch } = useAppContext();
  const [photoConfig, setPhotoConfig] = useState<IPhotoConfig>(
    state.currentPhoto?.config ?? DEFAULT_PHOTO_CONFIG
  );
  const [isHazeExpanded, setIsHazeExpanded] = useState(false);
  const [isRawExpanded, setIsRawExpanded] = useState(false);
  const [openSections, setOpenSections] = useState<string[]>(["Light"]);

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

  const toggleCameraWhiteBalance = () => {
    setPhotoConfig((currentConfig) => ({
      ...currentConfig,
      rawUseCameraWhiteBalance: !currentConfig.rawUseCameraWhiteBalance,
    }));
  };

  const groupedControls = sliderControls.reduce<
    Record<string, SliderControl[]>
  >((groups, control) => {
    return {
      ...groups,
      [control.section]: [...(groups[control.section] ?? []), control],
    };
  }, {});

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-steel-300 px-4 py-4">
        <h2 className="text-lg font-semibold text-steel-900">
          Adjustments
        </h2>
        <p className="mt-1 text-xs leading-5 text-steel-700">Refine the photo without changing the original.</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {photoConfig.rawSourceType === "arw" ? (
          <section className="mb-6">
            <button
              type="button"
              onClick={() => setIsRawExpanded((currentValue) => !currentValue)}
              className="flex h-9 w-full items-center justify-between rounded-md border border-steel-300 bg-white px-3 text-xs font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100 hover:text-steel-900"
              aria-expanded={isRawExpanded}
            >
              <span>Advanced RAW</span>
              <span>{isRawExpanded ? "-" : "+"}</span>
            </button>
            {isRawExpanded ? (
              <div className="mt-4 space-y-4 border-l-2 border-steel-300 pl-3">
                <label className="flex items-center gap-2 text-xs font-medium text-steel-700">
                  <input
                    type="checkbox"
                    checked={Boolean(photoConfig.rawUseCameraWhiteBalance)}
                    onChange={toggleCameraWhiteBalance}
                    className="h-4 w-4 rounded border-steel-600 text-steel-900"
                  />
                  Camera WB
                </label>
                {rawControls.map((control) => (
                  <CustomSlider
                    key={control.configKey}
                    {...control}
                    config={photoConfig}
                    onConfigUpdate={setPhotoConfig}
                    onReset={() => resetControl(control.configKey)}
                  />
                ))}
              </div>
            ) : null}
          </section>
        ) : null}
        {Object.entries(groupedControls).map(([section, controls]) => {
          return (
          <section key={section} className="mb-2 border-b border-steel-300 pb-3 last:border-b-0">
            <button type="button" className="mb-3 flex w-full items-center justify-between gap-3 py-2 text-left" aria-expanded={openSections.includes(section)} onClick={() => setOpenSections((current) => current.includes(section) ? current.filter((value) => value !== section) : [...current, section])}>
              <span className="text-sm font-semibold text-steel-900">
                {section}
              </span>
              <span aria-hidden="true" className="text-steel-700">{openSections.includes(section) ? "−" : "+"}</span>
            </button>
            {openSections.includes(section) ? <div className="space-y-4">
              {controls.map((control) =>
                control.configKey === "haze" ? (
                  <div key={control.configKey} className="space-y-3">
                    <CustomSlider
                      {...control}
                      config={photoConfig}
                      onConfigUpdate={setPhotoConfig}
                      onReset={() => resetControl(control.configKey)}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setIsHazeExpanded((currentValue) => !currentValue)
                      }
                      className="flex h-8 w-full items-center justify-between rounded-md border border-steel-300 bg-white px-3 text-xs font-semibold text-steel-700 shadow-sm transition hover:bg-steel-100 hover:text-steel-900"
                      aria-expanded={isHazeExpanded}
                    >
                      <span>Haze color mix</span>
                      <span>{isHazeExpanded ? "-" : "+"}</span>
                    </button>
                    {isHazeExpanded ? (
                      <div className="space-y-3 border-l-2 border-steel-300 pl-3">
                        {hazeColorControls.map((hazeControl) => (
                          <CustomSlider
                            key={hazeControl.configKey}
                            title={hazeControl.title}
                            configKey={hazeControl.configKey}
                            config={photoConfig}
                            min={0}
                            max={100}
                            step={1}
                            defaultValue={hazeControl.defaultValue}
                            formatValue={(value) => `${value}%`}
                            onConfigUpdate={setPhotoConfig}
                            onReset={() => resetControl(hazeControl.configKey)}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <CustomSlider
                    key={control.configKey}
                    {...control}
                    config={photoConfig}
                    onConfigUpdate={setPhotoConfig}
                    onReset={() => resetControl(control.configKey)}
                  />
                )
              )}
            </div> : null}
          </section>
          );
        })}
      </div>
    </div>
  );
};

export default ToolBox;
