import React, { useState } from "react";
import "./Header.css";
import LogoBoy from "../../assets/Logo_Boy.webp";
import SocialLinks from "../SocialLinks/SocialLinks";
import HolderLink from "../HolderPortal/HolderLink";
import OpenSeaMarketMenu from "./OpenSeaMarketMenu";
import AccountNav from "./AccountNav";

const NAV = [
  { href: "/#home", label: "Home" },
  { href: "/#news", label: "News" },
  { href: "/#story", label: "Story" },
  { href: "/#factions", label: "Factions" },
  { href: "/#map", label: "Map" },
  { href: "/#team", label: "Team" },
];

const Header = () => {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <a className="brand-lockup" href="/#home" onClick={close}>
        <img src={LogoBoy} alt="" width={400} height={400} className="brand-mark" />
        <span>Bedtime Creations</span>
      </a>
      <button
        className="menu-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="site-nav"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <nav id="site-nav" className={open ? "site-nav open" : "site-nav"}>
        <ul>
          {NAV.map((item) => (
            <li key={item.href}>
              <a href={item.href} onClick={close}>
                {item.label}
              </a>
            </li>
          ))}
          <li>
            <OpenSeaMarketMenu onActivate={close} />
          </li>
          <li>
            <HolderLink className="nav-holders" onActivate={close}>
              Build Avatar
            </HolderLink>
          </li>
          <li>
            <a className="nav-merch" href="/#merch" onClick={close}>
              Merch
            </a>
          </li>
          <li>
            <AccountNav onActivate={close} />
          </li>
        </ul>
        <SocialLinks className="social-row-menu" hideOpenSea />
      </nav>
      <SocialLinks className="social-row-desktop" hideOpenSea />
    </header>
  );
};

export default Header;
