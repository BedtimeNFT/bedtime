import React from "react";
import "./Footer.css";
import Illustration from "../../assets/Illustration_Webpage.webp";
import SocialLinks from "../SocialLinks/SocialLinks";

const Footer = () => {
  return (
    <footer className="site-footer">
      <img
        src={Illustration}
        alt="Bedtime Creations illustration"
        className="footer-scene"
        width={1920}
        height={8694}
        loading="lazy"
        decoding="async"
      />
      <div className="footer-panel">
        <div>
          <p className="footer-brand">Bedtime Creations</p>
          <p>
            The Lucid Realm. The live collection is 3,001 NFTs. Bedtime
            Creations x Ultra Kingdoms is on Steam as of December 3, 2026, and
            has been live on PlayStation and Xbox since October 2026. Mobile is
            coming soon.
          </p>
          <SocialLinks className="social-row-footer" />
        </div>
        <nav className="footer-links" aria-label="Footer">
          <a href="/#news">News</a>
          <a href="/#story">Story</a>
          <a href="/#factions">Factions</a>
          <a href="/#map">Map</a>
          <a href="https://opensea.io/collection/bedtime-creation-1" target="_blank" rel="noreferrer">Buy on OpenSea</a>
          <a href="https://opensea.io/collection/bedtime-creations-companions" target="_blank" rel="noreferrer">Minted out — find Companions on OpenSea</a>
          <a href="https://tokenthread.io" target="_blank" rel="noreferrer">Merch store</a>
        </nav>
      </div>
    </footer>
  );
};

export default Footer;
