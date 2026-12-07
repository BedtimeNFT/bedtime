import React from "react";
import HolderLink from "../HolderPortal/HolderLink";
import "./Holders.css";

const OPENSEA_COLLECTION = "https://opensea.io/collection/bedtime-creation-1";

const Holders = () => {
  return (
    <section className="section holders" id="holders">
      <p className="kicker">Holders</p>
      <h2>Own a Bedtime Creation? Get your 3D character</h2>
      <p className="lede">
        Holders connect a wallet so we can verify they own the token.
        Verification is a free signature: no transaction, and nothing is spent
        or transferred.
      </p>
      <p className="lede">
        Only the owner can then view their 3D Bedtime character. That character
        is the base for using it as an avatar in Ultra Kingdoms.
      </p>
      <div className="holders-actions">
        <HolderLink className="btn">Connect Wallet</HolderLink>
        <a className="btn btn-secondary" href={OPENSEA_COLLECTION} target="_blank" rel="noreferrer">
          Buy on OpenSea
        </a>
      </div>
    </section>
  );
};

export default Holders;
