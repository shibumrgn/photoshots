import React, { useState } from 'react'
import Stage from './Stage'
import ToolBox from './ToolBox'
import ToolSettings from './ToolSettings'

const ImageEditor = () => {
  return (
    <div className='h-screen'>
        <div className='flex h-full'>
            <div className='basis-3/12'>
              <ToolBox/>
            </div>
            <div className='basis-9/12 h-full flex items-center'>
                <Stage
                />
            </div>
        </div>

    </div>
  )
}

export default ImageEditor