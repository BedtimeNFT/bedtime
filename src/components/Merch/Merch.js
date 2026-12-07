import React, { useEffect, useState } from "react";
import "./Merch.css";
import { FEATURED_COLLECTION_URL, STORE_PRODUCTS, STORE_URL, productsFromCollection } from "../../data/storeProducts";

const Merch = () => {
  const [products, setProducts] = useState(STORE_PRODUCTS);

  useEffect(() => {
    let cancelled = false;
    fetch(FEATURED_COLLECTION_URL)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const featured = productsFromCollection(data);
        if (featured.length > 0) setProducts(featured);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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
        {products.map((product) => (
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
