import React from "react";
import "./Merch.css";
import { STORE_PRODUCTS, STORE_URL } from "../../data/storeProducts";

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
      </div>
      <ul className="merch-grid">
        {STORE_PRODUCTS.map((product) => (
          <li key={product.url}>
            <a href={product.url} target="_blank" rel="noopener noreferrer">
              <img
                src={product.image}
                alt={product.title}
                width={800}
                height={800}
                loading="lazy"
                decoding="async"
              />
              <span className="merch-title">{product.title}</span>
              <span className="merch-price">{product.price}</span>
            </a>
          </li>
        ))}
      </ul>
      <a className="btn" href={STORE_URL} target="_blank" rel="noopener noreferrer">
        Shop the store
      </a>
    </section>
  );
};

export default Merch;
