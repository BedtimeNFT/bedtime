// Fallback list used only when the Website Featured collection
// cannot be loaded or comes back empty.
//
// To change featured merch, add/remove/reorder products in the Shopify collection Website Featured.

export const STORE_URL = "https://tokenthread.io";

export const FEATURED_COLLECTION_URL =
  "https://tokenthread.io/collections/website-featured/products.json?limit=8";

export function productsFromCollection(data) {
  const products = data && Array.isArray(data.products) ? data.products : [];
  return products
    .slice(0, 8)
    .map((product) => {
      const prices = (product.variants || [])
        .map((variant) => Number(variant.price))
        .filter((price) => Number.isFinite(price));
      const image = product.images && product.images[0] && product.images[0].src;
      if (!product.title || !product.handle || !image || prices.length === 0) return null;
      const lowest = Math.min(...prices);
      return {
        title: product.title,
        price: `$${lowest.toFixed(2)}`,
        image,
        url: `https://tokenthread.io/products/${product.handle}`,
      };
    })
    .filter(Boolean);
}

export const STORE_PRODUCTS = [
  {
    title: "Bedtime Creations x Ultra Kingdoms Respawn at Bedtime Hoodie — Champion Hoodie",
    price: "$64.99",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/3845420504959086028_2048.jpg?v=1792456505",
    url: "https://tokenthread.io/products/bedtime-creations-x-ultra-kingdoms-respawn-at-bedtime-hoodie-champion-hoodie",
  },
  {
    title: "Bedtime Creations x Ultra Kingdoms One More Quest Hoodie — Champion Hoodie",
    price: "$64.99",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/16381807726554052739_2048.jpg?v=1792456530",
    url: "https://tokenthread.io/products/bedtime-creations-x-ultra-kingdoms-one-more-quest-hoodie-champion-hoodie",
  },
  {
    title: "Bedtime Creations Classic Logo Hoodie — Champion Hoodie",
    price: "$64.99",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/14934765308112893914_2048.jpg?v=1792456343",
    url: "https://tokenthread.io/products/bedtime-creations-classic-logo-hoodie-champion-hoodie",
  },
  {
    title: "Bedtime Creations x Ultra Kingdoms Respawn at Bedtime Tee",
    price: "$27.60",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/4559094784644524372_2048.jpg?v=1792347841",
    url: "https://tokenthread.io/products/bedtime-creations-x-ultra-kingdoms-respawn-at-bedtime-tee",
  },
  {
    title: "Bedtime Creations x Ultra Kingdoms Bedtime Is My Final Boss Tee",
    price: "$27.60",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/1784802411647658797_2048.jpg?v=1792347870",
    url: "https://tokenthread.io/products/bedtime-creations-x-ultra-kingdoms-bedtime-is-my-final-boss-tee",
  },
  {
    title: "Bedtime Creations x Ultra Kingdoms Men's Pajama Set",
    price: "$55.99",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/17525281946550849157_2048.jpg?v=1792295650",
    url: "https://tokenthread.io/products/bedtime-creations-x-ultra-kingdoms-mens-pajama-set",
  },
  {
    title: "Bedtime Creations x Ultra Kingdoms Gamer Tumbler 20oz — Frostlanders",
    price: "$39.99",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/14585259935811487482_2048.jpg?v=1792349929",
    url: "https://tokenthread.io/products/bedtime-creations-x-ultra-kingdoms-gamer-tumbler-20oz-frostlanders",
  },
  {
    title: "Bedtime Creations Mug — Candymen",
    price: "$10.78",
    image: "https://cdn.shopify.com/s/files/1/0894/7263/1077/files/943851206612860482_2048.jpg?v=1792297197",
    url: "https://tokenthread.io/products/bedtime-creations-mug-candymen",
  },
];
