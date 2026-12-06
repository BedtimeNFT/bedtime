// Featured products from the live TokenThread store.
//
// Refresh this list:
// 1. Fetch https://tokenthread.io/products.json?limit=250
// 2. Keep about 8 Bedtime Creations products. Prefer gaming merch:
//    hoodies, tees, pajamas, then mugs.
// 3. Skip anything that looks like a test, a draft, or a blank catalog item,
//    and skip anything with a zero price.
// 4. For each product save title, price (lowest variant, as $0.00),
//    the first Shopify CDN image, and
//    https://tokenthread.io/products/<handle>.

export const STORE_URL = "https://tokenthread.io";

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
