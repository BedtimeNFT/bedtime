import React from "react";
import "./Footer.css";
import { Link } from "react-router-dom";

// Images

import Illustration_Webpage from "../../assets/Illustration_Webpage.webp";
import TwitterIcon from "../../assets/logo-twitter.svg";
import DiscordIcon from "../../assets/logo-discord.svg";
import OpenseaIcon from "../../assets/socialIcon3.webp";


const Footer = () => {
  return (
    <div>
      <img
        src={Illustration_Webpage}
        alt="Illustration Webpage"
        class="footerimg"
        width={1920}
        height={8694}
        loading="lazy"
        decoding="async"
      />
      <div class="footer-socials">
        <Link to="https://x.com/bedtimenft">
          <img src={TwitterIcon} alt="Twitter" className="SocailIcon" width={31} height={26} />
        </Link>
        <Link to="https://discord.gg/bedtimecreations">
          <img src={DiscordIcon} alt="Discord" className="SocailIcon" width={33} height={25} />
        </Link>
        <Link to="https://opensea.io/collection/bedtime-creation-1">
          <img src={OpenseaIcon} alt="Bedtime Creations on OpenSea" className="SocailIcon-adj" width={63} height={63} />
        </Link>
        <Link to="https://opensea.io/collection/bedtime-creations-companions">
          <img src={OpenseaIcon} alt="Bedtime Creations Creations on OpenSea" className="SocailIcon-adj" width={63} height={63} />
        </Link>          
      </div>
    </div>
  );
};

export default Footer;


