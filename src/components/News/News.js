import React from "react";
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
          <h3>Already live on PlayStation and Xbox</h3>
          <p>Ultra Kingdoms has been live on PlayStation and Xbox since October 2026.</p>
        </article>
        <article>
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
