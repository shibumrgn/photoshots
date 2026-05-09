import React from "react";
import { FadeLoader } from "react-spinners";

const CustomSpinner = () => {
  return (
    <div className="grid place-items-center rounded-xl border border-slate-200 bg-white p-10 shadow-sm">
      <FadeLoader color="#2563eb" loading />
    </div>
  );
};

export default CustomSpinner;
