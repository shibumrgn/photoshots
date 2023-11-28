"use client"
import React, { ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { LuBeaker, LuCrop, LuDownload, LuSettings2 } from "react-icons/lu";
import ToolboxButton from '../buttons/ToolboxButton';
import AdjustOptions from './toolboxContents/AdjustButton';
import CustomSlider from '../custom/CustomSlider';
import BrightnessSlider from './toolboxContents/adjust/BrightnessSlider';
import { useAppContext } from '@/contexts/AppContextProvider';
import { IPhotoConfig } from './PhotoConfig';
import { AppActionTypes } from '@/constants/actions/AppActionsTypes';
import ContrastSlider from './toolboxContents/adjust/ConstrastSlider';
import BlurSlider from './toolboxContents/adjust/BlurSlider';
import RedSlider from './toolboxContents/adjust/RedSlider';
import GreenSlider from './toolboxContents/adjust/GreenSlider';
import BlueSlider from './toolboxContents/adjust/BlueSlider';

interface IToolBoxMenu {
  id: string,
  title: string,
  icon: ReactNode
}


const toolBoxMenus: IToolBoxMenu[] = [
  {
    icon: <LuSettings2/>,
    id: 'adjust',
    title: 'Adjust'
  },
  {
    icon: <LuBeaker/>,
    id: 'filters',
    title: 'Effects'
  },
  {
    icon: <LuCrop/>,
    id: 'crop',
    title: 'Crop'
  },
  {
    icon: <LuDownload/>,
    id: 'save',
    title: 'Save'
  }
];

const ToolBox = () => {

  const {state, dispatch} = useAppContext();
  const [photoConfig, setPhotoConfig] = useState<IPhotoConfig | undefined>(state.currentPhoto?.config)

  const updatePhotoConfig = useCallback((config: IPhotoConfig) => {
      dispatch({
          type: AppActionTypes.UPDATE_PHOTO_CONFIG,
          payload: config
      });
  }, [dispatch])

  useEffect(() => {
    if(!photoConfig) return;
    const timer = setInterval(() => updatePhotoConfig(photoConfig), 1000);
    return () => {
      clearInterval(timer);
    }
  }, [updatePhotoConfig, photoConfig]);
  

  const renderToolBoxMenus = useMemo(() => {
    return toolBoxMenus?.map(menu => {
      return <ToolboxButton
        iconType={menu.icon}
        title={menu.title}
        isHighlighted={false}
        key={menu.id}
      />
    });
  }, []);

  return (
    <div className='h-full '>
      {/* <h1 className='text-2xl'>Toolbox</h1> */}
      <div className='flex flex-row w-full h-full'>
        <div className='basis-3/12 bg-gray-900'>
          {renderToolBoxMenus}
        </div>
        <div className='basis-9/12 bg-gray-800'>
          <BrightnessSlider
            onConfigUpdate={setPhotoConfig}
          />
          <ContrastSlider
            onConfigUpdate={setPhotoConfig}
          />
          <BlurSlider
            onConfigUpdate={setPhotoConfig}
          />
          <RedSlider
            onConfigUpdate={setPhotoConfig}
          />
          <GreenSlider
            onConfigUpdate={setPhotoConfig}
          />
          <BlueSlider
            onConfigUpdate={setPhotoConfig}
          />
        </div>
      </div>
    </div>
  )
}

export default ToolBox