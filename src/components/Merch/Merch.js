import React from "react";
import "./Merch.css";
import LogoBoy from "../../assets/Logo_Boy.webp";
import Creation from "../../assets/1.webp";
import Frostlanders from "../../assets/Frostmen-Logo.webp";
import Candymen from "../../assets/Candymen-Logo.webp";

const Merch = () => {
  return (
    <section className="merch section" id="merch">
      <div className="merch-copy">
        <p className="kicker">Official store</p>
        <h2>Bedtime Creations merch</h2>
        <p>
          Gaming merch from Bedtime Creations: hoodies, tees, mugs, pajamas,
          and more. The shop lives on tokenthread.io.
        </p>
        <a className="btn" href="https://tokenthread.io" target="_blank" rel="noreferrer">
          Shop the store
        </a>
      </div>
      <div className="merch-art" aria-hidden="true">
        <img className="merch-hero-art" src={LogoBoy} alt="" width={400} height={400} loading="lazy" decoding="async" />
        <img src={Creation} alt="" width={1200} height={1200} loading="lazy" decoding="async" />
        <img src={Frostlanders} alt="" width={200} height={200} loading="lazy" decoding="async" />
        <img src={Candymen} alt="" width={200} height={200} loading="lazy" decoding="async" />
      </div>
    </section>
  );
};

export default Merch;
