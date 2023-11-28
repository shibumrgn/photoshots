"use client";
import CustomJimp from '@/constants/CustomJimp';
import { IPhoto } from '@/interfaces/IPhoto';
import Jimp from 'jimp';
// import {useJimp} from '@/constants/useJimp';
import Image from 'next/image';
import React, { useEffect, useMemo, useState } from 'react'
import CustomSpinner from '../custom/CustomSpinner';
import { useAppContext } from '@/contexts/AppContextProvider';
import { AppActionTypes } from '@/constants/actions/AppActionsTypes';
import { processPhotoConfig } from './PhotoConfig';
import { ColorActionName } from '@jimp/plugin-color';

interface IProps {
    // photo: Jimp;
}

const Stage = (props: IProps) => {

    const {state, dispatch} = useAppContext();
    const baseUrl = "https://picsum.photos/1080/1920";

    const [imageUrl, setImageUrl] = useState<string>();

    // const photo: IPhoto = useSelector((state: IAppState) => state?.photo);

    useEffect(() => {
        CustomJimp.read(baseUrl).then((image: Jimp) => {
            dispatch({
                type: AppActionTypes.UPDATE_PHOTO,
                payload: image
            });
        });
    }, [dispatch])

    useEffect(() => {
        (async () => {
            if(state?.currentPhoto?.data) {
                const time = Date.now();
                let data = state?.currentPhoto?.data;
                data = state?.currentPhoto?.config ? processPhotoConfig(state?.currentPhoto?.data, state?.currentPhoto?.config): data;
                console.log("processed in", (Date.now() - time) / 1000, " secs", state?.currentPhoto?.config);
                setImageUrl(await data?.getBase64Async(CustomJimp.MIME_JPEG));
            }
        })();
    }, [state.currentPhoto, state?.currentPhoto?.config]);

    const renderer = useMemo(() => {
        if(imageUrl) {
            return <Image
                    src={imageUrl}
                    width={100}
                    height={100}
                    className='w-fit h-fit'
                    alt='test'
                    style={{
                        maxWidth: '50%',
                        maxHeight: '90%'
                    }}
                />
        } else {
            return <CustomSpinner/>
        }
    }, [imageUrl]);

    
  return (
    <div className='
        h-full
        w-full
        text-red-400
        bg-black
        flex
        items-center
        justify-center'
    >
        {renderer}
    </div>
  )
}

export default Stage