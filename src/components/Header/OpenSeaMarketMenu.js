import React, { useEffect, useRef, useState } from "react";

const COLLECTIONS = [
  {
    href: "https://opensea.io/collection/bedtime-creation-1",
    label: "Bedtime Creations (OGs)",
  },
  {
    href: "https://opensea.io/collection/bedtime-creations-companions",
    label: "Bedtime Companions",
  },
];

const OpenSeaMarketMenu = ({ onActivate }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const focusIndexRef = useRef(0);

  const items = () =>
    listRef.current ? Array.from(listRef.current.querySelectorAll("a")) : [];

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const list = items();
    const target = list[focusIndexRef.current];
    if (target) target.focus();
    focusIndexRef.current = 0;
  }, [open]);

  const closeAndFocusButton = () => {
    setOpen(false);
    if (buttonRef.current) buttonRef.current.focus();
  };

  const onButtonKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusIndexRef.current = event.key === "ArrowUp" ? COLLECTIONS.length - 1 : 0;
      if (open) {
        const list = items();
        const target = list[focusIndexRef.current];
        if (target) target.focus();
        focusIndexRef.current = 0;
      } else {
        setOpen(true);
      }
    } else if (event.key === "Escape" && open) {
      setOpen(false);
    }
  };

  const onListKeyDown = (event) => {
    const list = items();
    const index = list.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      closeAndFocusButton();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (list.length) list[(index + 1) % list.length].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (list.length) list[(index - 1 + list.length) % list.length].focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  const onItemClick = () => {
    setOpen(false);
    if (onActivate) onActivate();
  };

  return (
    <div
      className="opensea-menu"
      ref={rootRef}
      onBlur={(event) => {
        // Ignore blur with no next target (e.g. iOS taps on links) so the tap still lands.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="opensea-toggle"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="opensea-market-list"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onButtonKeyDown}
      >
        OpenSea Market
        <span className="opensea-caret" aria-hidden="true" />
      </button>
      {open ? (
        <ul
          id="opensea-market-list"
          className="opensea-dropdown"
          ref={listRef}
          onKeyDown={onListKeyDown}
        >
          {COLLECTIONS.map(({ href, label }) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer" onClick={onItemClick}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default OpenSeaMarketMenu;
