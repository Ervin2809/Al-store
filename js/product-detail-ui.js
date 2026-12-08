/* Product detail presentation only. Product selection, availability rules, and pricing stay in app.js. */
window.ALSTORE_PRODUCT_DETAIL_UI = {
  renderHeader(product, helpers) {
    return `${helpers.tile(product)}<div><h2>${helpers.esc(product.name)}</h2></div>`;
  },
  renderPackages(product, state, helpers) {
    return product.packages.map((item, index) => {
      const unavailable = !!(product.drip && item[3] && item[3] !== "ready");
      const label = !product.drip || !unavailable
        ? "Stok tersedia"
        : item[3] === "maintenance" ? "Maintenance" : "Stok habis";
      return `<button class="pkg" data-i="${index}" aria-pressed="${state.pkg === index}"${unavailable ? ' disabled style="opacity:.45"' : ""}><small>${helpers.esc(item[0])}</small><b>${helpers.productPriceText(item[1], product)}</b><br><i>${label}</i></button>`;
    }).join("");
  }
};
