// "use client"; 
// import 'jimp';
// // import Jimp from 'jimp';
// // import Jimp from 'jimp';

import { useEffect, useState } from "react";

// let CustomJimp: any = undefined as any;

// if(typeof window !== undefined) {
//     CustomJimp = (window as any).Jimp;
// }


// export default CustomJimp;


// export function useJimp() {
//     const [jimp, setJimp] = useState(true);

//     useEffect(() => {
//         if(typeof window !== undefined) {
//             setJimp(new ((window as any)?.Jimp));
//         }
//     }, []);
//     return jimp;

// }



import * as _Jimp from 'jimp';

// @ts-ignore
const CustomJimp: typeof _Jimp = (typeof self !== 'undefined') ? (self.Jimp || _Jimp) : _Jimp;

export default CustomJimp;