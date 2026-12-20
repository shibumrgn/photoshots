import React from "react";
import { FadeLoader } from "react-spinners";

const CustomSpinner = () => {
  return (
    <div className="grid place-items-center rounded-xl border border-steel-300 bg-white p-10 shadow-sm">
      <FadeLoader color="#212529" loading />
    </div>
  );
};

export default CustomSpinner;
