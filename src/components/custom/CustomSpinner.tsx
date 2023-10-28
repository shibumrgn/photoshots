import React, { useState } from 'react'
import { FadeLoader } from 'react-spinners';
import ClipLoader from "react-spinners/ClipLoader";

const CustomSpinner = () => {
    let [loading, setLoading] = useState(true);
    let [color, setColor] = useState("#ff0000");
  return (
    <FadeLoader
        color={color}
        loading={loading}
        // cssOverride={override}
    />
  )
}

export default CustomSpinner