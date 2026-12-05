import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { HOLDER_APP_LIVE, HOLDER_APP_URL } from "../../holderPortal";
import "./HolderLink.css";

const HolderLink = ({ className = "", children, onActivate }) => {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (HOLDER_APP_LIVE) {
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
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          if (onActivate) onActivate();
          setOpen(true);
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div className="holder-notice-overlay" onClick={() => setOpen(false)}>
            <div
              className="holder-notice"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onClick={(event) => event.stopPropagation()}
            >
              <p id={titleId}>Holder portal opening soon</p>
              <button type="button" className="holder-notice-close" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default HolderLink;
