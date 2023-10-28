import React from 'react'
import Image from 'next/image';
import { faker } from '@faker-js/faker';
import CustomSpinner from './CustomSpinner';

interface IProps {
    className?: string;
    onClick?: () => void;
    height?: number;
    width?: number;
    src?: string;
}

const CustomImage = (props: IProps) => {

  if(!props.src) {
    return <CustomSpinner/>
  }
  return (
    <Image src={props.src} alt=''
          width={props.width || 100}
          height={props.height || 100}
          className={'w-full h-full '+props.className}
          onClick={props.onClick}
          style={{
            width: props.width,
            height: props.height
          }}
    />
  )
}

export default CustomImage