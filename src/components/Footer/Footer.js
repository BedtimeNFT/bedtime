import React from "react";
import "./Footer.css";
import Illustration from "../../assets/Illustration_Webpage.webp";
import TwitterIcon from "../../assets/logo-twitter.svg";
import DiscordIcon from "../../assets/logo-discord.svg";
import OpenseaIcon from "../../assets/socialIcon3.webp";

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
          <div className="footer-socials-inline">
            <a href="https://x.com/bedtimenft">
              <img src={TwitterIcon} alt="Bedtime Creations on X" width={31} height={26} />
            </a>
            <a href="https://discord.gg/bedtimecreations">
              <img src={DiscordIcon} alt="Discord" width={33} height={25} />
            </a>
            <a href="https://opensea.io/collection/bedtime-creation-1">
              <img src={OpenseaIcon} alt="Bedtime Creations on OpenSea" width={63} height={63} />
            </a>
          </div>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <a href="#news">News</a>
          <a href="#story">Story</a>
          <a href="#factions">Factions</a>
          <a href="#map">Map</a>
          <a href="https://opensea.io/collection/bedtime-creation-1" target="_blank" rel="noreferrer">Buy on OpenSea</a>
          <a href="https://opensea.io/collection/bedtime-creations-companions" target="_blank" rel="noreferrer">Minted out — find Companions on OpenSea</a>
          <a href="https://tokenthread.io" target="_blank" rel="noreferrer">Merch store</a>
        </nav>
      </div>
      <div className="footer-socials">
        <a href="https://x.com/bedtimenft">
          <img src={TwitterIcon} alt="Bedtime Creations on X" className="SocailIcon" width={31} height={26} />
        </a>
        <a href="https://discord.gg/bedtimecreations">
          <img src={DiscordIcon} alt="Discord" className="SocailIcon" width={33} height={25} />
        </a>
        <a href="https://opensea.io/collection/bedtime-creation-1">
          <img src={OpenseaIcon} alt="Bedtime Creations on OpenSea" className="SocailIcon-adj" width={63} height={63} />
        </a>
        <a href="https://opensea.io/collection/bedtime-creations-companions">
          <img src={OpenseaIcon} alt="Bedtime Creations Companions on OpenSea" className="SocailIcon-adj" width={63} height={63} />
        </a>
      </div>
    </footer>
  );
};

export default Footer;
