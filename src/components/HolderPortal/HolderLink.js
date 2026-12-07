import React from "react";
import { HOLDER_APP_URL } from "../../holderPortal";

const HolderLink = ({ className = "", children, onActivate }) => {
  return (
    <a
      className={className}
      href={HOLDER_APP_URL}
      target="_blank"
      rel="noreferrer"
      onClick={onActivate}
    >
      {children}
    </a>
  );
};

export default HolderLink;
