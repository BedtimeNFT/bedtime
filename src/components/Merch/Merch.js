import React from "react";
import "./Merch.css";
import PortraitA from "../../assets/1.webp";
import PortraitB from "../../assets/7.webp";
import PortraitC from "../../assets/14.webp";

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
      <div className="merch-art">
        <img src={PortraitA} alt="Bedtime Creations character" width={1200} height={1200} loading="lazy" decoding="async" />
        <img src={PortraitB} alt="Bedtime Creations character" width={1200} height={1200} loading="lazy" decoding="async" />
        <img className="merch-wide" src={PortraitC} alt="Bedtime Creations character" width={1200} height={1200} loading="lazy" decoding="async" />
      </div>
    </section>
  );
};

export default Merch;
