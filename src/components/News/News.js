import React from "react";
import "./News.css";
import Woodlanders from "../../assets/Woodlanders-logo.webp";
import Candymen from "../../assets/Candymen-Logo.webp";
import Demons from "../../assets/Demon-Logo.webp";
import Frostlanders from "../../assets/Frostmen-Logo.webp";
import Mystics from "../../assets/Mystics-Logo.webp";

// PLACEHOLDER: this repo has no official Ultra Kingdoms Steam URL.
const STEAM_URL = "https://store.steampowered.com/";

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
        Bedtime Creations x Ultra Kingdoms is the game from Bedtime Creations.
        Ultra Kingdoms is a low-poly world of the same five factions.
      </p>
      <article className="news-feature">
        <p className="news-date">December 3, 2026</p>
        <h3>Bedtime Creations x Ultra Kingdoms launched on Steam</h3>
        <p>
          Ultra Kingdoms, Bedtime Creations’ low-poly game, launched on Steam
          on December 3, 2026.
        </p>
        <a className="btn" href={STEAM_URL}>
          Steam page
        </a>
        <p className="placeholder-note">
          Placeholder link. This project does not include the official Ultra
          Kingdoms Steam URL yet.
        </p>
      </article>
      <div className="news-grid">
        <article>
          <h3>PlayStation and Xbox</h3>
          <p>PlayStation and Xbox versions of Ultra Kingdoms are coming.</p>
        </article>
        <article>
          <h3>Mobile</h3>
          <p>A mobile version of Ultra Kingdoms is coming.</p>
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
