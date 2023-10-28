"use client"
import React, { ReactNode, useEffect, useState } from 'react'
import { IconType } from 'react-icons';
import { LuSettings2 } from 'react-icons/lu'

interface IProps {
    title: string;
    isHighlighted?: boolean;
    iconType: ReactNode;
}

const ToolboxButton = (props: IProps) => {

    const [isHighlighted, setIsHighlighted] = useState(props.isHighlighted);

    useEffect(() => {
      if(props.isHighlighted) {
        setIsHighlighted(true);
      }
    }, [props.isHighlighted])
    

  return (
    <div className={`
        flex flex-col items-center justify-center aspect-square
        cursor-pointer
        ${isHighlighted? 'bg-gray-800': ''}`}
        onMouseOver={() => setIsHighlighted(true)}
        onMouseOut={() => !props?.isHighlighted && setIsHighlighted(false)}
    >
        <span>{props.iconType}</span>
        <span>{props.title}</span>
    </div>
  )
}

export default ToolboxButton