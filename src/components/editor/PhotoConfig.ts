import { ColorActionName } from "@jimp/plugin-color";
import Jimp from "jimp"
import { config } from "process";

export interface IPhotoConfig {
    uid?: string;
    blur?: number,
    brightness?: number,
    contrast?: number,
    greyScale?: boolean,
    flip?: {
        x: boolean,
        y: boolean;
    },
    rotate?: 90 | 180 | 270 | 360,
    gaussianBlur?: number;
    red?: number,
    green?: number,
    blue?: number
}

export const processPhotoConfig = (refJimp: Jimp, config: IPhotoConfig) => {
    const jimp = refJimp.clone();
    if(config.blur && config.blur > 0) {
        jimp.blur(config.blur);
    }
    if(config.gaussianBlur && config.gaussianBlur > 0) {
        jimp.gaussian(config.gaussianBlur);
    }
    if(config.rotate) {
        jimp.rotate(config.rotate);
    }
    if(config.brightness) {
        jimp.brightness(config.brightness);
    }
    if(config.contrast) {
        jimp.contrast(config.contrast);
    }
    if(config.greyScale) {
        jimp.greyscale();
    }
    if(config.red) {
        jimp.color([
            {
                apply: ColorActionName.RED,
                params: [config.red]
            }
        ])
    }
    if(config.green) {
        jimp.color([
            {
                apply: ColorActionName.GREEN,
                params: [config.green]
            }
        ])
    }
    if(config.blue) {
        jimp.color([
            {
                apply: ColorActionName.BLUE,
                params: [config.blue]
            }
        ])
    }

    return jimp;
}