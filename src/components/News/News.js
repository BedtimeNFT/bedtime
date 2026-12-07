import React, { useId } from "react";
import "./News.css";
import Woodlanders from "../../assets/Woodlanders-logo.webp";
import Candymen from "../../assets/Candymen-Logo.webp";
import Demons from "../../assets/Demon-Logo.webp";
import Frostlanders from "../../assets/Frostmen-Logo.webp";
import Mystics from "../../assets/Mystics-Logo.webp";

const STEAM_URL = "https://store.steampowered.com/app/2691250/Ultra_Kingdoms/";
const PLAY_URL = "https://www.ultrakingdoms.com/";

const FACTIONS = [
  ["Woodlanders", Woodlanders],
  ["Candymen", Candymen],
  ["Demons", Demons],
  ["Frostlanders", Frostlanders],
  ["Mystics", Mystics],
];

const NewsCloud = () => {
  const filterId = `news-cloud-${useId().replace(/:/g, "")}`;
  return (
    <svg className="news-cloud" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id={filterId} x="-3%" y="-4%" width="106%" height="110%" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="dilated" />
          <feFlood floodColor="#1c355f" result="ink" />
          <feComposite in="ink" in2="dilated" operator="in" result="solid" />
          <feComposite in="solid" in2="SourceAlpha" operator="out" result="outline" />
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#${filterId})`} fill="#ffffff">
        <rect x="64" y="124" width="872" height="396" rx="88" />
        <circle cx="170" cy="112" r="74" />
        <circle cx="310" cy="90" r="80" />
        <circle cx="455" cy="86" r="78" />
        <circle cx="590" cy="96" r="74" />
        <circle cx="720" cy="112" r="68" />
        <circle cx="78" cy="250" r="46" />
        <circle cx="922" cy="270" r="46" />
        <circle cx="220" cy="508" r="30" />
        <circle cx="430" cy="522" r="32" />
        <circle cx="660" cy="506" r="28" />
        <circle cx="850" cy="496" r="26" />
      </g>
    </svg>
  );
};

const News = () => {
  return (
    <section className="news section" id="news">
      <p className="kicker">News</p>
      <h2>Updates</h2>
      <p className="lede">
        Ultra Kingdoms is a multi-world multiverse of 14 connected worlds. The
        Bedtime Creations world is playable inside it.
      </p>
      <article className="news-feature">
        <NewsCloud />
        <p className="news-date">December 3, 2026</p>
        <h3>Bedtime Creations x Ultra Kingdoms is now on Steam</h3>
        <p>
          Bedtime Creations x Ultra Kingdoms went live on Steam on December 3,
          2026. The Bedtime Creations world is one of 14 connected worlds in
          the Ultra Kingdoms multiverse.
        </p>
        <div className="news-actions">
          <a className="btn" href={STEAM_URL} target="_blank" rel="noopener noreferrer">
            Steam page
          </a>
          <a className="btn btn-secondary" href={PLAY_URL} target="_blank" rel="noopener noreferrer">
            Play in Ultra Kingdoms
          </a>
        </div>
      </article>
      <div className="news-grid">
        <article>
          <NewsCloud />
          <h3>Already live on PlayStation and Xbox</h3>
          <p>Ultra Kingdoms has been live on PlayStation and Xbox since October 2026.</p>
        </article>
        <article>
          <NewsCloud />
          <h3>Mobile coming soon</h3>
          <p>A mobile version of Ultra Kingdoms is coming soon.</p>
        </article>
      </div>
      <ul className="faction-row">
        {FACTIONS.map(([name, image]) => (
          <li key={name}>
            <img src={image} alt="" width={200} height={200} loading="lazy" decoding="async" />
            <span>{name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default News;
