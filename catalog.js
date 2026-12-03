(function () {
  const productKey = "outr-catalog-v1";
  const legacyProductKey = "outr-user-products-v1";
  const orderKey = "outr-orders-v1";
  const categories = ["Tops", "Layers", "Bottoms", "Accessories"];
  const imagePattern = /^data:image\/(png|jpeg|webp|gif);base64,/;
  const seedProducts = [
    { id: "studio-tee", name: "Studio Box Tee", category: "Tops", price: 42, tag: "Best seller", art: "tee" },
    { id: "daily-hoodie", name: "Daily Uniform Hoodie", category: "Layers", price: 88, tag: "New", art: "hoodie" },
    { id: "off-duty-pant", name: "Off-Duty Trouser", category: "Bottoms", price: 96, tag: "", art: "pants" },
    { id: "side-note-cap", name: "Side Note Cap", category: "Accessories", price: 34, tag: "", art: "cap" }
  ];

  function isProduct(product) {
    return Boolean(
      product &&
      typeof product.id === "string" &&
      typeof product.name === "string" &&
      product.name.trim() &&
      categories.includes(product.category) &&
      Number.isFinite(product.price) &&
      product.price > 0 &&
      (typeof product.image === "undefined" || imagePattern.test(product.image)) &&
      (typeof product.art === "undefined" || ["tee", "hoodie", "pants", "cap"].includes(product.art)) &&
      (typeof product.description === "undefined" || typeof product.description === "string") &&
      (typeof product.tag === "undefined" || typeof product.tag === "string")
    );
  }

  function readArray(key, label) {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Saved " + label + " data is not a list.");
    return parsed;
  }

  function getProducts() {
    const saved = readArray(productKey, "product");
    if (saved !== null) {
      if (!saved.every(isProduct)) throw new Error("Saved product data is invalid.");
      return saved;
    }

    let products = seedProducts.slice();
    const legacy = readArray(legacyProductKey, "legacy product");
    if (legacy !== null) {
      if (!legacy.every(isProduct)) throw new Error("Previously uploaded product data is invalid.");
      products = products.concat(legacy);
    }
    saveProducts(products);
    return products;
  }

  function saveProducts(products) {
    if (!Array.isArray(products) || !products.every(isProduct)) {
      throw new Error("Cannot save invalid product data.");
    }
    localStorage.setItem(productKey, JSON.stringify(products));
    window.dispatchEvent(new CustomEvent("outr:products-changed"));
  }

  function getOrders() {
    const orders = readArray(orderKey, "order");
    if (orders === null) return [];
    if (!orders.every((order) =>
      order && typeof order.id === "string" &&
      typeof order.createdAt === "string" &&
      typeof order.customer === "object" &&
      Array.isArray(order.items) &&
      Number.isFinite(order.total) &&
      ["New", "Processing", "Shipped"].includes(order.status)
    )) {
      throw new Error("Saved order data is invalid.");
    }
    return orders;
  }

  function saveOrders(orders) {
    if (!Array.isArray(orders)) throw new Error("Orders must be a list.");
    localStorage.setItem(orderKey, JSON.stringify(orders));
    window.dispatchEvent(new CustomEvent("outr:orders-changed"));
  }

  function productArtwork(type) {
    const drawings = {
      tee: '<path d="M112 113l43-24 25 18 21-18 46 24 31 55-32 17-17-25v169H131V160l-18 25-32-17z" fill="#fff" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M155 89q25 40 46 0" fill="none" stroke="#000" stroke-width="4"/><path d="M132 160h97m-97 149h97" stroke="#000" stroke-width="2"/><text x="146" y="226" font-size="16" font-family="Arial,sans-serif" font-weight="900" letter-spacing="2">OUTR.</text>',
      hoodie: '<path d="M141 112q7-48 38-48t39 48l27 10 34 48-31 22-18-26v151H129V166l-18 26-31-22 34-48z" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M154 111q1-34 25-34t26 34l-26 20z" fill="#fff" stroke="#000" stroke-width="3"/><path d="M178 133v80m-14-73 7 28m21-28-7 28M132 242h92v37h-92z" fill="none" stroke="#fff" stroke-width="3"/><text x="151" y="266" fill="#fff" font-size="11" font-family="Arial,sans-serif" font-weight="900" letter-spacing="2">OUTR.</text>',
      pants: '<path d="M129 75h101l-5 104-4 155h-52l-11-132-11 132h-52l-4-155z" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M129 92h101m-97 19h93m-56-24v72m-57-14h44m51 0h-43" fill="none" stroke="#fff" stroke-width="3"/><path d="M123 166h43v15h-43zm63 0h43v15h-43z" fill="#fff"/>',
      cap: '<path d="M82 200q9-92 88-99 66-6 101 70l13 35H82z" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M82 200q58-18 105 6t97 0" fill="none" stroke="#fff" stroke-width="4"/><path d="M170 105v83m-50-47q24-34 51-36m4 0q42 2 65 39" fill="none" stroke="#fff" stroke-width="2"/><text x="150" y="170" fill="#fff" font-size="14" font-family="Arial,sans-serif" font-weight="900" letter-spacing="1">O.</text>'
    };
    const art = drawings[type] || drawings.tee;
    return '<svg viewBox="0 0 360 360" role="img" aria-label="OUTR. ' + type + ' illustration" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M0 0h360v360H0z" fill="#fff"/><path d="M18 18h324v324H18z" fill="none" stroke="#000"/>' +
      '<text x="31" y="44" font-size="9" font-family="Arial,sans-serif" font-weight="700" letter-spacing="2">OUTR. / OBJECT 001</text>' +
      art + '<text x="30" y="326" font-size="9" font-family="Arial,sans-serif" font-weight="700" letter-spacing="2">MADE TO MOVE — 001</text></svg>';
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function formatPrice(price) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
  }

  window.OUTR = {
    categories,
    escapeHtml,
    formatPrice,
    getOrders,
    getProducts,
    productArtwork,
    saveOrders,
    saveProducts
  };
})();
